import React from 'react';
import CounterScene from './CounterScene';

const departments=[
  ['Art & design','elephant-study.webp','An artwork of three elephants crossing a textured red hillside'],
  ['Fashion','atelier-rail.webp','Neutral-toned clothing on a brass rail in a softly lit studio'],
  ['Food','pastry-case.webp','Chocolate-topped croissants inside a bakery box']
];
export default function MarketCover({category,browse,children}){
  const items=departments.map(([title,file,alt])=>({id:title,title,alt,meta:'Explore department',photo:'/images/'+file,open:()=>browse(title)}));
  const initialIndex=Math.max(0,items.findIndex(item=>item.id===category));
  return <CounterScene items={items} initialIndex={initialIndex}>{children}</CounterScene>;
}
