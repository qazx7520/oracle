"""Create or rehearse restoring a consistent SQLite file without replacing another DB."""
import argparse
import os
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path


def validate(database):
    if database.execute("PRAGMA quick_check").fetchall() != [("ok",)]:
        raise ValueError("SQLite quick_check failed")
    if database.execute("PRAGMA foreign_key_check").fetchone() is not None:
        raise ValueError("SQLite foreign_key_check failed")


def copy_database(source, output, *, restore=False):
    source = source.resolve(strict=True)
    destination = output.absolute()
    if not source.is_file() or destination.exists() or destination.is_symlink():
        raise ValueError("Use a regular source file and a new destination")

    # Restore can only create a new path. Never reuse an existing WAL/SHM file.
    sidecars = (str(destination)+"-wal", str(destination)+"-shm", str(destination)+"-journal")
    if any(Path(path).exists() or Path(path).is_symlink() for path in sidecars):
        raise ValueError("Destination has SQLite sidecar files")

    descriptor, name = tempfile.mkstemp(dir=destination.parent, prefix=".waka-snapshot-")
    os.close(descriptor)
    temporary = Path(name)
    try:
        with closing(sqlite3.connect(source.as_uri()+"?mode=ro", uri=True, timeout=5)) as original:
            if restore:
                validate(original)
            with closing(sqlite3.connect(temporary, timeout=5)) as copy:
                original.backup(copy, pages=128)
                copy.execute("PRAGMA journal_mode=DELETE")
                validate(copy)
        with temporary.open("rb") as artifact:
            os.fsync(artifact.fileno())
        # A hard link publishes the completed snapshot exclusively and atomically.
        os.link(temporary, destination)
        directory = os.open(destination.parent, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(directory)
        finally:
            os.close(directory)
    finally:
        temporary.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["backup", "restore"])
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    try:
        copy_database(args.source, args.output, restore=args.action == "restore")
    except (OSError, ValueError, sqlite3.Error) as error:
        parser.exit(1, f"Snapshot failed: {error}\n")
    print("Validated SQLite file written")


if __name__ == "__main__":
    main()
