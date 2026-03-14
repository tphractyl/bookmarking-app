import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { getSessions, getSession } from '../lib/db';
import type { Session } from '../lib/types';
import './Visualize.css';

type GNode = d3.SimulationNodeDatum & {
  id: string;
  title: string;
  type: 'root' | 'category' | 'bookmark';
  url?: string;
  childCount: number;
  expanded: boolean;
  color: string;
  radius: number;
  sessionId?: string;
  children?: GNode[];
};

type GLink = d3.SimulationLinkDatum<GNode> & { id: string };

const PALETTE = [
  '#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444',
  '#8b5cf6', '#06b6d4', '#22c55e', '#eab308', '#f97316',
  '#a855f7', '#3b82f6', '#16a34a', '#d97706', '#dc2626',
  '#6366f1', '#14b8a6', '#84cc16', '#fb923c', '#e11d48',
];

function nodeRadius(type: GNode['type'], childCount: number) {
  if (type === 'root') return 44;
  if (type === 'bookmark') return 7;
  return Math.max(18, Math.min(36, 14 + Math.sqrt(childCount) * 3));
}

function truncate(s: string, max: number) {
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

export default function Visualize() {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<{ expandAll: () => void; collapseAll: () => void } | null>(null);
  const allExpandedRef = useRef(false);

  const [sessions, setSessions] = useState<Session[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [graphLoading, setGraphLoading] = useState(false);
  const [info, setInfo] = useState<{ title: string; url?: string; count?: number } | null>(null);

  useEffect(() => {
    getSessions().then(s => {
      setSessions(s);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (selected.size === 0) return;
    buildGraph();
  }, [selected]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'e' && e.key !== 'E') return;
      if (!graphRef.current) return;
      if (allExpandedRef.current) {
        graphRef.current.collapseAll();
        allExpandedRef.current = false;
      } else {
        graphRef.current.expandAll();
        allExpandedRef.current = true;
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function toggleSession(id: string) {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function buildGraph() {
    if (!containerRef.current) return;
    setGraphLoading(true);

    const data = await Promise.all([...selected].map(id => getSession(id)));

    // Clear previous graph
    containerRef.current.innerHTML = '';
    allExpandedRef.current = false;

    const sessionColors = new Map([...selected].map((id, i) => [id, PALETTE[i % PALETTE.length]]));

    // Merge categories across sessions: same name → same node, sized by total bookmarks
    const categoryMap = new Map<string, { count: number; color: string; children: GNode[]; sessionId: string }>();
    for (const session of data) {
      const color = sessionColors.get(session.id)!;
      for (const cat of session.categories) {
        const key = cat.name.toLowerCase().trim();
        const bookmarkNodes: GNode[] = cat.bookmarks.map(b => ({
          id: `bm-${b.id}`,
          title: b.title || b.url,
          type: 'bookmark',
          url: b.url,
          childCount: 0,
          expanded: false,
          color: '#334155',
          radius: 7,
          sessionId: session.id,
        }));
        if (categoryMap.has(key)) {
          const existing = categoryMap.get(key)!;
          existing.count += cat.bookmarks.length;
          existing.children.push(...bookmarkNodes);
        } else {
          categoryMap.set(key, {
            count: cat.bookmarks.length,
            color,
            children: bookmarkNodes,
            sessionId: session.id,
          });
        }
      }
    }

    const root: GNode = {
      id: 'root',
      title: `${data.length} Session${data.length > 1 ? 's' : ''}`,
      type: 'root',
      childCount: categoryMap.size,
      expanded: true,
      color: '#7c3aed',
      radius: 44,
    };

    const categoryNodes: GNode[] = [...categoryMap.entries()].map(([key, val], i) => ({
      id: `cat-${key}`,
      title: [...categoryMap.keys()][i],
      type: 'category',
      childCount: val.count,
      expanded: false,
      color: val.color,
      radius: nodeRadius('category', val.count),
      sessionId: val.sessionId,
      children: val.children,
    }));

    const initNodes: GNode[] = [root, ...categoryNodes];
    const initLinks: GLink[] = categoryNodes.map(n => ({
      id: `root-${n.id}`,
      source: 'root',
      target: n.id,
    }));

    setGraphLoading(false);
    graphRef.current = renderGraph(initNodes, initLinks, containerRef.current, setInfo);
  }

  return (
    <div className="visualize-page">
      {/* Sidebar */}
      <aside className="vis-sidebar">
        <p className="vis-sidebar-label">Sessions</p>
        {loading ? (
          <div className="spinner" style={{ margin: '20px auto' }} />
        ) : sessions.length === 0 ? (
          <p className="vis-empty">No sessions yet</p>
        ) : (
          <ul className="vis-session-list">
            {sessions.map((s, i) => (
              <li key={s.id} className="vis-session-item">
                <label className="vis-session-label">
                  <span
                    className="vis-color-dot"
                    style={{ background: PALETTE[i % PALETTE.length] }}
                  />
                  <input
                    type="checkbox"
                    checked={selected.has(s.id)}
                    onChange={() => toggleSession(s.id)}
                  />
                  <span className="vis-session-name">{s.name}</span>
                </label>
                <span className="vis-session-count">{s.tab_count}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="vis-hint-key">Press E to expand / collapse all</p>
      </aside>

      {/* Canvas */}
      <div className="vis-canvas-wrap">
        {selected.size === 0 && (
          <div className="vis-placeholder">
            <p>Select one or more sessions to visualize</p>
          </div>
        )}
        {graphLoading && (
          <div className="vis-placeholder">
            <div className="spinner" />
          </div>
        )}
        <div ref={containerRef} className="vis-canvas" />
        {info && (
          <div className="vis-info">
            <span className="vis-info-title">{info.title}</span>
            {info.url
              ? <span className="vis-info-url">{info.url}</span>
              : info.count !== undefined && <span className="vis-info-count">{info.count} items</span>
            }
          </div>
        )}
      </div>
    </div>
  );
}

function renderGraph(
  initNodes: GNode[],
  initLinks: GLink[],
  container: HTMLDivElement,
  setInfo: (i: { title: string; url?: string; count?: number } | null) => void,
): { expandAll: () => void; collapseAll: () => void } {
  const width = container.clientWidth;
  const height = container.clientHeight;

  const svg = d3.select(container).append('svg').attr('width', '100%').attr('height', '100%');
  const zoomG = svg.append('g');
  svg.call(d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.05, 6]).on('zoom', e => zoomG.attr('transform', e.transform)));

  const linkG = zoomG.append('g');
  const nodeG = zoomG.append('g');

  let nodes = initNodes;
  let links = initLinks;

  const simulation = d3.forceSimulation<GNode>(nodes)
    .force('link', d3.forceLink<GNode, GLink>(links).id(d => d.id).distance(d => {
      const t = d.target as GNode;
      return t.type === 'bookmark' ? 50 : 140;
    }).strength(d => (d.target as GNode).type === 'category' ? 0.5 : 0.8))
    .force('charge', d3.forceManyBody().strength(d => {
      const n = d as GNode;
      return n.type === 'root' ? -800 : n.type === 'category' ? -250 : -80;
    }))
    .force('center', d3.forceCenter(width / 2, height / 2).strength(0.04))
    .force('collision', d3.forceCollide<GNode>().radius(d => d.radius + 8).strength(0.7));

  function update() {
    const link = linkG.selectAll<SVGLineElement, GLink>('line').data(links, d => d.id);
    link.enter().append('line')
      .attr('stroke', d => (d.target as GNode).color ?? '#334155')
      .attr('stroke-width', d => (d.target as GNode).type === 'bookmark' ? 0.8 : 1.6)
      .attr('stroke-opacity', 0.3)
      .merge(link);
    link.exit().remove();

    const node = nodeG.selectAll<SVGGElement, GNode>('g.node').data(nodes, d => d.id);
    const entered = node.enter().append('g').attr('class', 'node')
      .style('cursor', d => d.type === 'root' ? 'default' : 'pointer')
      .call(d3.drag<SVGGElement, GNode>()
        .on('start', (e, d) => { if (!e.active) simulation.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
        .on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; })
        .on('end', (e, d) => { if (!e.active) simulation.alphaTarget(0); d.fx = null; d.fy = null; }))
      .on('mouseenter', (_, d) => setInfo({ title: d.title, url: d.url, count: d.type !== 'bookmark' ? d.childCount : undefined }))
      .on('mouseleave', () => setInfo(null))
      .on('click', (e, d) => { e.stopPropagation(); handleClick(d); });

    entered.filter(d => d.type === 'root').append('circle')
      .attr('r', d => d.radius + 10).attr('fill', 'none')
      .attr('stroke', '#7c3aed').attr('stroke-width', 1).attr('stroke-opacity', 0.2);

    entered.append('circle')
      .attr('r', d => d.radius)
      .attr('fill', d => d.color)
      .attr('fill-opacity', d => d.type === 'bookmark' ? 0.65 : 0.88)
      .attr('stroke', d => d.color).attr('stroke-width', 1.5).attr('stroke-opacity', 0.5);

    entered.filter(d => d.type !== 'bookmark').append('text')
      .attr('text-anchor', 'middle').attr('dy', d => d.radius + 13)
      .attr('fill', '#cbd5e1').attr('font-size', d => d.type === 'root' ? 13 : 11)
      .attr('font-weight', d => d.type === 'root' ? 700 : 500)
      .attr('pointer-events', 'none')
      .text(d => truncate(d.title, d.type === 'root' ? 22 : 18));

    entered.filter(d => d.type === 'category' && d.childCount > 0).append('text')
      .attr('text-anchor', 'middle').attr('dy', '0.35em')
      .attr('fill', 'white').attr('font-size', 10).attr('font-weight', 700)
      .attr('pointer-events', 'none').text(d => d.childCount);

    entered.filter(d => d.type === 'category').append('text')
      .attr('class', 'expand-icon').attr('text-anchor', 'middle')
      .attr('dy', d => -d.radius - 4).attr('fill', d => d.color)
      .attr('font-size', 14).attr('font-weight', 900).attr('pointer-events', 'none')
      .text(d => d.expanded ? '−' : '+');

    node.exit().remove();
    nodeG.selectAll<SVGGElement, GNode>('g.node').select('.expand-icon').text(d => d.expanded ? '−' : '+');

    simulation.nodes(nodes);
    (simulation.force('link') as d3.ForceLink<GNode, GLink>).links(links);
    simulation.alpha(0.15).restart();
  }

  simulation.on('tick', () => {
    linkG.selectAll<SVGLineElement, GLink>('line')
      .attr('x1', d => (d.source as GNode).x ?? 0).attr('y1', d => (d.source as GNode).y ?? 0)
      .attr('x2', d => (d.target as GNode).x ?? 0).attr('y2', d => (d.target as GNode).y ?? 0);
    nodeG.selectAll<SVGGElement, GNode>('g.node')
      .attr('transform', d => `translate(${d.x ?? 0},${d.y ?? 0})`);
  });

  function handleClick(d: GNode) {
    if (d.type === 'root') return;
    if (d.url) { window.open(d.url, '_blank'); return; }
    d.expanded ? collapse(d) : expand(d);
  }

  function expand(d: GNode) {
    const childNodes: GNode[] = (d.children ?? []).map(child => ({
      ...child,
      id: `${d.id}-${child.id}`,
      x: (d.x ?? 0) + (Math.random() - 0.5) * 40,
      y: (d.y ?? 0) + (Math.random() - 0.5) * 40,
    }));
    const childLinks: GLink[] = childNodes.map(cn => ({ id: `${d.id}-lnk-${cn.id}`, source: d.id, target: cn.id }));
    const existingIds = new Set(nodes.map(n => n.id));
    const newNodes = childNodes.filter(n => !existingIds.has(n.id));
    nodes.forEach(n => { n.fx = n.x; n.fy = n.y; });
    nodes = [...nodes, ...newNodes];
    links = [...links, ...childLinks.filter(l => !links.some(x => x.id === l.id))];
    d.expanded = true;
    simulation.nodes(nodes);
    (simulation.force('link') as d3.ForceLink<GNode, GLink>).links(links);
    update();
    setTimeout(() => { nodes.forEach(n => { n.fx = null; n.fy = null; }); simulation.alpha(0.05).restart(); }, 600);
  }

  function collapse(d: GNode) {
    function descendants(id: string): string[] {
      const kids = links
        .filter(l => (typeof l.source === 'string' ? l.source : (l.source as GNode).id) === id)
        .map(l => typeof l.target === 'string' ? l.target : (l.target as GNode).id);
      return [...kids, ...kids.flatMap(descendants)];
    }
    const toRemove = new Set(descendants(d.id));
    nodes = nodes.filter(n => !toRemove.has(n.id));
    links = links.filter(l => {
      const s = typeof l.source === 'string' ? l.source : (l.source as GNode).id;
      const t = typeof l.target === 'string' ? l.target : (l.target as GNode).id;
      return !toRemove.has(s) && !toRemove.has(t);
    });
    d.expanded = false;
    update();
  }

  function expandAll() {
    const toExpand = nodes.filter(n => n.type === 'category' && !n.expanded);
    if (!toExpand.length) return;
    const newNodes: GNode[] = [];
    const newLinks: GLink[] = [];
    for (const d of toExpand) {
      const childNodes: GNode[] = (d.children ?? []).map(child => ({
        ...child,
        id: `${d.id}-${child.id}`,
        x: (d.x ?? 0) + (Math.random() - 0.5) * 40,
        y: (d.y ?? 0) + (Math.random() - 0.5) * 40,
      }));
      newNodes.push(...childNodes);
      newLinks.push(...childNodes.map(cn => ({ id: `${d.id}-lnk-${cn.id}`, source: d.id, target: cn.id })));
      d.expanded = true;
    }
    const existingIds = new Set(nodes.map(n => n.id));
    const existingLinkIds = new Set(links.map(l => l.id));
    nodes.forEach(n => { n.fx = n.x; n.fy = n.y; });
    nodes = [...nodes, ...newNodes.filter(n => !existingIds.has(n.id))];
    links = [...links, ...newLinks.filter(l => !existingLinkIds.has(l.id))];
    simulation.nodes(nodes);
    (simulation.force('link') as d3.ForceLink<GNode, GLink>).links(links);
    update();
    setTimeout(() => { nodes.forEach(n => { n.fx = null; n.fy = null; }); simulation.alpha(0.05).restart(); }, 800);
  }

  function collapseAll() {
    const keepIds = new Set(nodes.filter(n => n.type === 'root' || n.type === 'category').map(n => n.id));
    nodes = nodes.filter(n => keepIds.has(n.id));
    links = links.filter(l => {
      const s = typeof l.source === 'string' ? l.source : (l.source as GNode).id;
      const t = typeof l.target === 'string' ? l.target : (l.target as GNode).id;
      return keepIds.has(s) && keepIds.has(t);
    });
    nodes.forEach(n => { if (n.type !== 'root') n.expanded = false; });
    update();
  }

  update();
  return { expandAll, collapseAll };
}
