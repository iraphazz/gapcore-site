import { useState } from 'react';
import LightField from '../LightField';
import GlassReveal from '../GlassReveal';

/** Só no laboratório (/lab/efeitos, dev): monta e desmonta uma cena, para conferir a limpeza de contextos. */
export default function LabToggle({ which, logo }: { which: 'light-field' | 'glass'; logo?: string }) {
  const [on, setOn] = useState(true);
  return (
    <div style={{ position: 'relative', height: '100%' }}>
      <button type="button" data-lab-toggle={which} onClick={() => setOn((v) => !v)} style={{ position: 'absolute', zIndex: 5, top: 12, right: 12 }}>
        {on ? 'Desmontar' : 'Montar'} {which}
      </button>
      {on && which === 'light-field' && <LightField id="lab-campo" channel="lab" />}
      {on && which === 'glass' && logo && <GlassReveal logo={logo} label="GAPCORE" />}
    </div>
  );
}
