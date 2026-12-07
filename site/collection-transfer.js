'use strict';

const WakaTransfer=(()=>{
  const format='waka-oracle-collection';
  const version=1;
  const maxBytes=128*1024;

  function cardId(value,cards){
    const id=typeof value==='string'&&/^\d{1,3}$/.test(value)?Number(value):value;
    if(!Number.isInteger(id)||!cards.has(id))throw new Error('Unknown card ID');
    return id;
  }

  function date(value){
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(value))return null;
    const instant=new Date(value);
    return Number.isNaN(instant.valueOf())?null:instant.toISOString();
  }

  function extract(owned,records,favorites,cards){
    if(![owned,records,favorites].every(list=>Array.isArray(list)&&list.length<=400)){
      throw new Error('Invalid backup lists');
    }
    const ids=new Set(owned.map(value=>cardId(value,cards)));
    const saved=[...new Set(favorites.map(value=>cardId(value,cards)))];
    if(saved.some(id=>!ids.has(id)))throw new Error('Favorite card is not owned');
    const dated=new Map();
    for(const row of records){
      if(!row||typeof row!=='object')throw new Error('Invalid record');
      const id=cardId(row.id,cards);
      if(!ids.has(id))throw new Error('Record without owned card');
      const createdAt=date(row.createdAt);
      if(createdAt&&(!dated.has(id)||createdAt<dated.get(id)))dated.set(id,createdAt);
    }
    return {owned:[...ids],records:[...dated].map(([id,createdAt])=>({id,createdAt})),favorites:saved};
  }

  function createBackup(collection,favorites,cards){
    const owned=collection.owned.filter(id=>cards.has(id));
    return {format,version,...extract(owned,
      collection.records.filter(row=>owned.includes(Number(row.id))),
      [...favorites].filter(id=>owned.includes(id)),cards)};
  }

  function parse(text,cards){
    if(typeof text!=='string'||new TextEncoder().encode(text).length>maxBytes)throw new Error('Backup exceeds limit');
    const value=JSON.parse(text);
    if(value?.format===format&&value.version===version){
      return extract(value.owned,value.records,value.favorites,cards);
    }
    if(value?.app==='Waka Oracle 4.0'&&value.format===undefined&&value.version===undefined){
      return extract(value.owned,value.records,[],cards);
    }
    throw new Error('Unsupported backup version');
  }

  function merge(collection,favorites,incoming,cards){
    const existing=new Set(collection.records.map(row=>Number(row.id)));
    const imported=incoming.records.filter(row=>!existing.has(row.id)).map(row=>({
      id:row.id, mood:cards.get(row.id).tag, note:'', createdAt:row.createdAt
    }));
    return {
      collection:{...collection,owned:[...new Set([...collection.owned,...incoming.owned])],records:[...collection.records,...imported]},
      favorites:[...new Set([...favorites,...incoming.favorites])]
    };
  }

  async function commit(storage,keys,readState,incoming,cards,locks){
    function transaction(){
      const before=[storage.getItem(keys.collection),storage.getItem(keys.favorites)];
      const previousCollection=before[0]===null?null:JSON.parse(before[0]);
      if(before[0]!==null&&(!Array.isArray(previousCollection?.owned)||!Array.isArray(previousCollection?.records))){
        throw new Error('Existing backup must remain intact');
      }
      if(before[1]!==null&&!Array.isArray(JSON.parse(before[1])))throw new Error('Existing favorites must remain intact');
      const state=readState();
      const next=merge(state.collection,state.favorites,incoming,cards);
      const values=[JSON.stringify(next.collection),JSON.stringify(next.favorites)];
      const names=[keys.collection,keys.favorites];
      const written=[];
      try{
        for(const [index,key] of names.entries()){
          if(values[index]===before[index])continue;
          storage.setItem(key,values[index]);
          written.push(index);
        }
      }catch(error){
        for(const index of written.reverse()){
          const old=before[index];
          if(old===null)storage.removeItem(names[index]);
          else storage.setItem(names[index],old);
        }
        throw error;
      }
      return next;
    }
    return locks?locks.request('waka-oracle-transfer',transaction):transaction();
  }

  return {maxBytes,createBackup,parse,merge,commit};
})();

if(typeof module!=='undefined')module.exports=WakaTransfer;
