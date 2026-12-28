import React, {useEffect, useState} from 'react';
import Icon from './Icon';
import {api} from './ui';
import {Loupe} from './MarketStickers';
import ListingGrid from './ListingGrid';
import {LoadMore} from './Finds';

export const interestUrl = category => '/?interest=' + encodeURIComponent(category);
export const tagName = category => '#' + (category === 'Art & design' ? 'art' : category.toLowerCase());

function useInterests() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  function retry() { setAttempt(n => n + 1); }

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api('interests', undefined, controller.signal).then(setData).catch(e => {
      if (!controller.signal.aborted) setError(e.message);
    });
    function restore(e) { if (e.persisted) retry(); }
    window.addEventListener('pageshow', restore);
    return () => {
      controller.abort();
      window.removeEventListener('pageshow', restore);
    };
  }, [attempt]);

  async function toggle(category) {
    if (busy || !data) return;
    setBusy(true);
    setError('');
    try {
      setData(await api('interests', {category, follow: !data.following.includes(category)}));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const warning = error && <p role="alert">{error} <button type="button" onClick={retry}>Refresh</button></p>;
  return {data, busy, toggle, warning};
}

export function MyInterests() {
  const {data, busy, toggle, warning} = useInterests();
  const [editing, setEditing] = useState(false);
  return <section id="profile-interests" tabIndex={-1} className="myInterests">
    <div className="interestTop">
      <h2>Interests</h2>
      {data && <button type="button" disabled={busy} aria-expanded={editing}
        onClick={() => setEditing(!editing)}>{editing ? 'Done' : data.following.length ? 'Edit' : 'Add interests'}</button>}
    </div>
    {warning}
    {data && <div className="interestChips">
      {editing ? data.categories.map(name => {
        const has = data.following.includes(name);
        return <button key={name} type="button" disabled={busy} aria-pressed={has} onClick={() => toggle(name)}>
          <Icon name={has ? 'check' : 'plus'}/>{tagName(name)}
        </button>;
      }) : data.following.length ? data.following.map(name =>
        <a key={name} href={interestUrl(name)+'&from=profile'}>{tagName(name)}</a>) :
        <>
          <p>Explore a topic, then follow it to keep it here.</p>
          {data.categories.slice(0,3).map(name =>
            <a key={name} href={interestUrl(name)+'&from=profile'}>{tagName(name)}</a>)}
        </>}
    </div>}
    {editing && <small role="status">{busy ? 'Saving…' : 'Changes save automatically. Only you can see this list.'}</small>}
  </section>;
}

export function InterestPage({category, user, signIn, catalog, failed, loadMore, pagination, bookmarks, openItem, shopLink, href}) {
  const {data, busy, toggle, warning} = useInterests();
  const all = category === 'All';
  const known = all || catalog?.categories.includes(category);
  const following = data?.following.includes(category);
  const profile = new URLSearchParams(location.search).get('from') === 'profile' && user;
  const section = category === 'Services' ? 'services' : 'shopping';
  const link = '/?section=' + section;
  const page = catalog?.products;
  if (!catalog) return failed ? null : <p role="status">Finding listings…</p>;
  if (!known) return <section className="marketEmpty"><Loupe/><h1>Interest unavailable</h1><a href="/">Browse all listings</a></section>;
  return <div className="tagPage directory">
    <a className="tagBack" href={profile ? '/account#profile-interests' : link}><Icon name="left"/>
      {profile ? 'Profile' : category === 'Services' ? 'Services' : 'Market'}</a>
    <div className="tagBanner">
      <h1 id="seller-index" tabIndex={-1}>{all ? "Interests" : tagName(category)}</h1>
      {!all && <button className="marketPrimary" type="button" disabled={busy || !data} aria-pressed={Boolean(following)}
        onClick={() => user ? toggle(category) : signIn(location.pathname + location.search)}>
        <Icon name={following ? 'check' : 'plus'}/>{following ? 'Remove interest' : 'Add interest'}
      </button>}
      {warning}
    </div>
    <nav className="interestChips" aria-label="Browse interests">{catalog.categories.filter(c => c !== category).map(c =>
      <a key={c} href={interestUrl(c)+(profile ? '&from=profile' : '')}>{tagName(c)}</a>)}</nav>
    <h2 id="market-products">{all ? "Latest listings" : "Listings in "+category}</h2>
    {page.items.length ? <ListingGrid items={page.items} href={href} bookmarks={bookmarks} openItem={openItem}
      shopLink={item => shopLink(item.shop, 'maker-' + item._id)}/> :
      <div className="directoryEmpty"><Loupe/><p>No listings in this interest yet.</p><a href={link}>Explore other listings</a></div>}
    {page.next && <LoadMore shelf="products" label="listings" pagination={pagination} onLoad={loadMore}/>}
  </div>;
}
