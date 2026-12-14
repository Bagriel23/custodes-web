"use client";

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BookOpen, Camera, ChevronRight, Feather, Globe, Images, MessageCircle, MessagesSquare, NotebookPen, Pencil, Plus, Trash2, UserRound, X } from 'lucide-react';
import type { GuildState } from './portal-data';
import './records-feed.css';

const sections = {
  feed: { label: 'Feed da guilda', singular: 'Publicação', icon: Feather, empty: 'Ainda não há publicações no feed.', hint: 'Relatos, imagens e histórias publicados pelos membros da Custodes aparecem aqui.' },
  album: { label: 'Álbum', singular: 'Álbum', icon: Images, empty: 'O álbum aguarda sua primeira imagem.', hint: 'Guarde os retratos, as cenas e as ilustrações das suas aventuras.' },
  diarios: { label: 'Diários', singular: 'Diário', icon: NotebookPen, empty: 'O primeiro diário ainda não foi aberto.', hint: 'Deixe uma página escrita na voz de seu personagem.' },
  memes: { label: 'Memes', singular: 'Meme', icon: MessageCircle, empty: 'Ainda não há memes da guilda.', hint: 'Reúna aqui os momentos que viraram piada na mesa.' },
};
type Kind = keyof typeof sections;
type Post = { id: string; kind: Kind; authorName: string; characterName: string | null; ownCharacterId: string | null; mine: number; title: string; body: string; imageUrl: string | null; createdAt: number; updatedAt: number };
type Filter = { type: 'mine' | 'by' | 'character'; value: string; label: string };
type Page = { posts: Post[]; after: string | null };
const day = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Manaus' });

async function getPage(params: URLSearchParams, signal?: AbortSignal): Promise<Page> {
  const response = await fetch('/api/records?' + params, { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Não foi possível consultar os registros.');
  return response.json();
}
async function saveForm(data: FormData) {
  const response = await fetch('/api/records', { method: 'POST', body: data });
  if (!response.ok) {
    const result = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(result?.error || 'Não foi possível salvar o registro.');
  }
}
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Tente novamente em instantes.';

function Composer({ guild, kind, post, onCancel, onSaved }: { guild: GuildState; kind: Kind; post?: Post; onCancel: () => void; onSaved: (kind: Kind) => void }) {
  const [category, setCategory] = useState<Kind>(post?.kind ?? kind);
  const [removeImage, setRemoveImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = useRef('');
  const titleInput = useRef<HTMLInputElement>(null);
  useEffect(() => { titleInput.current?.focus(); }, []);
  const currentImage = post?.imageUrl && !removeImage;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const file = data.get('image');
    if (file && typeof file !== 'string' && file.size > 3 * 1024 * 1024) { setError('A imagem deve ter até 3 MB.'); return; }
    if (!id.current) id.current = post?.id ?? crypto.randomUUID();
    data.set('id', id.current);
    data.set('action', post ? 'edit' : 'create');
    if (post) data.set('version', String(post.updatedAt));
    if (removeImage) data.set('removeImage', '1');
    setBusy(true); setError('');
    try { await saveForm(data); onSaved(category); }
    catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  }
  return <form className="rf-form" onSubmit={submit}>
    <div className="rf-form-title"><h3>{post ? 'Editar registro' : 'Novo registro'}</h3><button type="button" className="rf-icon" onClick={onCancel} disabled={busy} aria-label="Fechar formulário"><X size={18}/></button></div>
    <p className="rf-visibility"><Globe size={15}/> O registro e sua assinatura ficarão visíveis a todos que acessarem o portal.</p>
    <div className="rf-fields">
      <label className="rf-wide">Título<input ref={titleInput} name="title" defaultValue={post?.title} maxLength={100} required /></label>
      <label>Assinatura pública<input name="authorName" defaultValue={post?.authorName ?? guild.character?.name ?? ''} autoComplete="off" placeholder="Seu nome de jogador ou apelido" maxLength={60} required /></label>
      <label>Personagem<select name="characterId" defaultValue={post ? post.ownCharacterId ?? '' : guild.character?.id ?? ''}><option value="">Sem personagem</option>{guild.characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Publicar em<select name="kind" value={category} onChange={e => setCategory(e.target.value as Kind)}>{(Object.keys(sections) as Kind[]).map(k => <option key={k} value={k}>{sections[k].label}</option>)}</select></label>
      <label className="rf-wide">Texto ou legenda<textarea name="body" defaultValue={post?.body} maxLength={3000} rows={4} /></label>
      <div className="rf-upload rf-wide"><label><span><Camera size={17}/>{post?.imageUrl && !removeImage ? 'Substituir imagem' : 'Anexar imagem'}{category === 'album' && !currentImage ? ' (obrigatória)' : ''}</span><input type="file" name="image" accept="image/jpeg,image/png,image/webp" required={category === 'album' && !currentImage} /><small>JPEG, PNG ou WebP de até 3 MB.</small></label>
        {post?.imageUrl && <label className="rf-check"><input type="checkbox" checked={removeImage} onChange={e => setRemoveImage(e.target.checked)} />Remover imagem atual</label>}
      </div>
    </div>
    {error && <p role="alert" className="rf-error">{error}</p>}
    <div className="rf-actions"><button className="action primary" disabled={busy}>{busy ? 'Salvando…' : post ? 'Salvar alterações' : 'Publicar registro'}</button><button type="button" className="rf-plain" disabled={busy} onClick={onCancel}>Cancelar</button></div>
  </form>;
}

function PostCard({ post, onFilter, onEdit, onRemoved }: { post: Post; onFilter: (filter: Filter) => void; onEdit: (post: Post) => void; onRemoved: () => void }) {
  const { icon: Icon, singular } = sections[post.kind];
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function remove() {
    if (busy) return;
    const data = new FormData();
    data.set('id', post.id); data.set('action', 'delete'); data.set('version', String(post.updatedAt));
    setBusy(true); setError('');
    try { await saveForm(data); onRemoved(); } catch (cause) { setError(errorText(cause)); setBusy(false); }
  }
  return <article className="rf-card">
    <div className="rf-meta"><span><Icon size={15}/>{singular}</span><time dateTime={new Date(post.createdAt).toISOString()}>{day.format(post.createdAt)}</time></div>
    <h3>{post.title}</h3>
    <div className="rf-byline"><button type="button" onClick={() => onFilter({ type: 'by', value: post.id, label: `Autor · ${post.authorName}` })}><UserRound size={14}/>{post.authorName}</button>
      {post.characterName && <><span>·</span><button type="button" onClick={() => onFilter({ type: 'character', value: post.id, label: `Personagem · ${post.characterName}` })}><BookOpen size={14}/>{post.characterName}</button></>}
    </div>
    {post.imageUrl && <a className="rf-image" href={post.imageUrl} target="_blank" rel="noopener" aria-label={'Ampliar imagem de ' + post.title}><img src={post.imageUrl} alt={post.title} loading="lazy" /></a>}
    {post.body && <p className="rf-body">{post.body}</p>}
    {post.mine === 1 && <div className="rf-own">{deleting ? <><span>Excluir este registro?</span><button type="button" disabled={busy} onClick={remove}>{busy ? 'Excluindo…' : 'Sim, excluir'}</button><button type="button" disabled={busy} onClick={() => setDeleting(false)}>Cancelar</button></> : <><button type="button" onClick={() => onEdit(post)}><Pencil size={14}/>Editar</button><button type="button" onClick={() => setDeleting(true)}><Trash2 size={14}/>Excluir</button></>}</div>}
    {error && <p className="rf-error" role="alert">{error}</p>}
  </article>;
}

function Posts({ kind, filter, onFilter, onEdit, onRemoved }: { kind: Kind; filter: Filter | null; onFilter: (filter: Filter) => void; onEdit: (post: Post) => void; onRemoved: () => void }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [after, setAfter] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const query = new URLSearchParams({category: kind});
  if (filter) query.set(filter.type, filter.value);
  const key = query.toString();
  useEffect(() => {
    const request = new AbortController();
    getPage(new URLSearchParams(key), request.signal).then(data => { setPosts(data.posts); setAfter(data.after); })
      .catch(cause => { if (!request.signal.aborted) setError(errorText(cause)); })
      .finally(() => { if (!request.signal.aborted) setLoading(false); });
    return () => request.abort();
  }, [key, reload]);
  async function more() {
    if (!after || loading) return;
    const params = new URLSearchParams(key); params.set('after', after);
    setLoading(true); setError('');
    try { const data = await getPage(params); setPosts(p => [...p, ...data.posts]); setAfter(data.after); }
    catch (cause) { setError(errorText(cause)); } finally { setLoading(false); }
  }
  const { icon: Icon, empty, hint } = sections[kind];
  return <>
    {posts.length > 0 && <div className={'rf-grid' + (kind === 'album' ? ' rf-gallery' : '')}>{posts.map(post => <PostCard key={post.id} post={post} onFilter={onFilter} onEdit={onEdit} onRemoved={onRemoved} />)}</div>}
    {!posts.length && !loading && !error && <div className="rf-empty"><Icon size={30}/><h3>{filter ? 'Nenhum registro neste filtro.' : empty}</h3>{!filter && <p>{hint}</p>}</div>}
    {loading && <p className="rf-message" role="status">Carregando registros…</p>}
    {error && <div className="rf-message rf-error" role="alert">{error} <button type="button" onClick={after ? more : () => { setLoading(true); setError(''); setReload(n => n + 1); }}>Tentar novamente</button></div>}
    {after && !loading && !error && <button className="action secondary rf-more" type="button" onClick={more}>Carregar mais registros</button>}
  </>;
}

function Collection({ kind, guild }: { kind: Kind; guild: GuildState | null }) {
  const [editor, setEditor] = useState<Post | 'new' | null>(null);
  const [filter, setFilter] = useState<Filter | null>(null);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState('');
  const { icon: Icon, label } = sections[kind];
  function refresh(text: string) { setMessage(text); setVersion(v => v + 1); }
  return <section className="rf-page" aria-labelledby="records-heading">
    <div className="rf-head"><div className="rf-head-title"><Icon aria-hidden="true"/><h2 id="records-heading">{label}</h2></div>
      {guild?.signedIn ? <button type="button" className="action primary" onClick={() => { setEditor('new'); setMessage(''); }}><Plus size={17}/>Novo registro</button> : guild && <a className="action secondary" href={'/signin-with-chatgpt?return_to=' + encodeURIComponent('/#registros/' + kind)} target="_top"><Pencil size={16}/>Entrar para publicar</a>}
    </div>
    {editor && guild?.signedIn && <Composer key={editor === 'new' ? 'new' : editor.id} guild={guild} kind={kind} post={editor === 'new' ? undefined : editor} onCancel={() => setEditor(null)} onSaved={destination => { setEditor(null); setFilter(null); refresh('Registro salvo.'); if (kind !== 'feed' && destination !== kind) window.location.hash = 'registros/' + destination; }} />}
    <div className="rf-filters"><span><Globe size={15}/> Registros públicos</span>{guild?.signedIn && <button className="rf-plain" aria-pressed={filter?.type === 'mine'} onClick={() => setFilter(filter?.type === 'mine' ? null : { type: 'mine', label: 'Meus registros', value: '1' })}>Meus registros</button>}
      {filter && <button className="rf-filter-chip" type="button" onClick={() => setFilter(null)} aria-label={'Remover filtro ' + filter.label}>{filter.label}<X size={13}/></button>}
    </div>
    {message && <p className="rf-message" role="status">{message}</p>}
    <Posts key={`${version}/${filter?.type}/${filter?.value}/${Boolean(guild?.signedIn)}`} kind={kind} filter={filter} onFilter={setFilter} onEdit={p => { setMessage(''); setEditor(p); }} onRemoved={() => { setFilter(null); refresh('Registro excluído.'); }} />
  </section>;
}
export function RecordsFeed({ section, guild }: { section: string; guild: GuildState | null }) {
  const kind = Object.hasOwn(sections, section) ? section as Kind : 'feed';
  return <Collection key={kind} kind={kind} guild={guild}/>;
}

export function FeedPreview() {
  const [page, setPage] = useState<Page | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    getPage(new URLSearchParams({ preview: '1' }), request.signal).then(setPage).catch(() => { if (!request.signal.aborted) setError(true); });
    return () => request.abort();
  }, [attempt]);
  return <section className="wrap rf-preview" aria-labelledby="rf-preview-title"><div className="hall-heading">
      <h2 id="rf-preview-title"><MessagesSquare aria-hidden="true" />Feed da guilda</h2>
      <a href="#registros/feed">Ver feed</a>
    </div>
    {error ? <p className="rf-message" role="status">O feed está indisponível. <button type="button" onClick={() => { setError(false); setAttempt(n => n + 1); }}>Tentar novamente</button></p> : !page ? <p className="rf-message" role="status">Carregando registros…</p> : page.posts.length ? <ul className="rf-preview-list">{page.posts.map(post => <li key={post.id}><a href={'#registros/' + post.kind}><span><small>{sections[post.kind].singular} · {post.authorName}</small><strong>{post.title}</strong></span><ChevronRight size={15}/></a></li>)}</ul> : <p className="rf-preview-empty">Ainda não há registros publicados pela comunidade.</p>}
  </section>;
}
