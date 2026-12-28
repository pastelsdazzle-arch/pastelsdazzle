'use client';
import { useState } from 'react';
import { Check as Tick } from 'lucide-react';
import { COLOUR_GROUPS, isLight, shadeFor, shadesOf } from '@/lib/colours';
import { Field, Group, Modal, SearchBox } from './ui';

const HEX = /^#[0-9A-F]{6}$/;

/** Window with ready-made shades, lighter and darker versions of the chosen one, and any custom colour. */
export function ColourPicker({ hex, name, onClose, onPick }: { hex: string; name: string; onClose: () => void; onPick: (hex: string, name: string) => void }) {
  const [shade, setShade] = useState(hex.toUpperCase());
  const [label, setLabel] = useState(name);
  const [typed, setTyped] = useState(hex.toUpperCase());
  const [q, setQ] = useState('');
  const find = q.trim().toLowerCase();
  const groups = COLOUR_GROUPS.map((g) => ({ ...g, shades: find && !g.name.toLowerCase().includes(find) ? g.shades.filter(([n]) => n.toLowerCase().includes(find)) : g.shades })).filter((g) => g.shades.length);
  const pick = (value: string, colour?: string) => {
    setShade(value);
    setTyped(value);
    // Never replace a name the owner typed themselves.
    if (colour && (!label.trim() || shadeFor(label))) setLabel(colour);
  };
  return (
    <Modal title="Choose a colour" onClose={onClose}>
      <div className="adm-grid">
        <SearchBox placeholder="Search a colour, for example emerald" value={q} onChange={setQ} />
        <div className="adm-pal" role="group" aria-label="Ready-made colours">
          {groups.map((g) => (
            <div key={g.name}>
              <span className="lab">{g.name}</span>
              <div className="dots">
                {g.shades.map(([n, value]) => (
                  <button key={n} type="button" className={value === shade ? 'on' : ''} title={n} aria-label={n} aria-pressed={value === shade} style={{ backgroundColor: value, color: isLight(value) ? '#241b18' : '#fff' }} onClick={() => pick(value, n)}>
                    {value === shade && <Tick size={16} />}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {!groups.length && <p className="adm-sub">No ready-made colour has that name. Pick any shade below instead.</p>}
        </div>
        <Group label="Lighter or darker">
          <div className="adm-shades">
            {shadesOf(shade).map((s, i) => <button key={`${s}-${i}`} type="button" title={s} aria-label={i === 4 ? `Chosen shade ${s}` : `${i < 4 ? 'Lighter' : 'Darker'} shade ${s}`} className={i === 4 ? 'on' : ''} style={{ backgroundColor: s }} onClick={() => pick(s)} />)}
          </div>
        </Group>
        <div className="adm-row">
          <Field label="Any other shade" hint="Tap the box to choose from every colour."><input className="adm-swatch wide" type="color" value={shade} onChange={(e) => pick(e.target.value.toUpperCase())} /></Field>
          <Field label="Colour code"><input className="adm-in" value={typed} maxLength={7} onChange={(e) => { const v = `#${e.target.value.toUpperCase().replace(/[^0-9A-F]/g, '')}`.slice(0, 7); setTyped(v); if (HEX.test(v)) setShade(v); }} /></Field>
          <Field label="Colour name"><input className="adm-in" value={label} maxLength={60} placeholder="Dusty Blush" onChange={(e) => setLabel(e.target.value)} /></Field>
        </div>
      </div>
      <div className="adm-actions">
        <button type="button" className="adm-btn" onClick={onClose}>Go back</button>
        <button type="button" className="adm-btn pri" disabled={!HEX.test(typed)} onClick={() => onPick(shade, label.trim())}><span className="adm-dot" style={{ backgroundColor: shade }} /> Use this colour</button>
      </div>
    </Modal>
  );
}
