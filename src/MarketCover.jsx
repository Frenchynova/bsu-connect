import React from 'react';
import CounterScene from './CounterScene';

export const departments=[
  ['Art & design','elephant-study.webp'],
  ['Fashion','atelier-rail.webp'],
  ['Food','pastry-case.webp']
];
export default function MarketCover({browse,children}){
  const items=departments.map(([title,file])=>({id:title,title,meta:'Explore department',photo:'/images/'+file,open:()=>browse(title)}));
  return <CounterScene items={items}>{children}</CounterScene>;
}
