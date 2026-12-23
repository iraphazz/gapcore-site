import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap } from 'gsap';
import { createTextBlur } from '../motion/text-blur';
import { clamp01, ease, lin, mix } from './curvas';

gsap.registerPlugin(ScrollTrigger);

/** Rolagem de cada etapa, em telas (o dono pediu no máximo ~0,6), e a pausa na última. */
const PASSO = 0.58;
const PAUSA = 0.5;

/**
 * Como trabalhamos (Fase 6). Desktop: palco preso por position: sticky. `c` é a posição da câmera ao longo do fio (0 =
 * etapa 1, 4 = etapa 5) e tudo sai dela: o fio (canvas 2D, desenhado só quando a rolagem muda), a etapa que chega e a
 * que sai. Depois da última, a luz desce pelo fio em direção ao Contato.
 * Abaixo de 1024 px: lista em fluxo; o fio cresce ao lado e cada texto entra ao subir na tela.
 */
export function initProcesso(): () => void {
  const section = document.querySelector<HTMLElement>('[data-processo]');
  const canvas = section?.querySelector<HTMLCanvasElement>('[data-processo-canvas]');
  const lista = section?.querySelector<HTMLElement>('[data-processo-etapas]');
  const ctx = canvas?.getContext('2d');
  if (!section || !canvas || !lista || !ctx) return () => {};
  const etapas = Array.from(lista.querySelectorAll<HTMLElement>('[data-processo-etapa]'));
  const N = etapas.length;
  const mm = gsap.matchMedia();
  const textos = () => etapas.map((e) => Array.from(e.querySelectorAll<HTMLElement>('[data-text-blur]')).map((t) => createTextBlur(t)));

  mm.add('(min-width: 1024px)', () => {
    const telas = (N - 1) * PASSO + PAUSA;
    section.style.setProperty('--processo-telas', String(telas));
    const blur = textos();
    let W = 1;
    let H = 1;
    let A = 1;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = canvas.clientWidth;
      H = canvas.parentElement!.clientHeight; // a tela; o canvas é mais alto (processo.css)
      A = canvas.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(A * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    /** Altura do fio no ponto u; depois da última etapa ele desce para o Contato. */
    const y = (u: number) => H * (0.735 + 0.05 * Math.sin(u * 2.4 + 0.6) + 0.022 * Math.sin(u * 5.1)) + H * 9 * Math.max(0, u - (N - 1)) ** 2;
    /** `c`: câmera; `luz`: até onde o fio está aceso. */
    const fio = (c: number, luz: number) => {
      const D = W * 0.8;
      const X = W / 2;
      const px = (u: number) => X + (u - c) * D;
      const risco = (de: number, ate: number) => {
        ctx.beginPath();
        const n = Math.max(2, Math.ceil(((ate - de) * D) / 10));
        for (let i = 0; i <= n; i++) {
          const u = mix(de, ate, i / n);
          ctx.lineTo(px(u), y(u));
        }
      };
      const ini = c - 0.66;
      const fim = c + 0.66;
      ctx.clearRect(0, 0, W, A);
      ctx.lineCap = 'round';
      risco(ini, fim);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgb(184 128 255 / 0.2)';
      ctx.stroke();
      const lx = px(luz);
      const ly = y(luz);
      if (luz > ini) {
        const g = (a: number) => {
          const l = ctx.createLinearGradient(lx - W * 0.6, 0, lx, 0);
          l.addColorStop(0, `rgb(123 44 191 / ${a * 0.25})`);
          l.addColorStop(0.7, `rgb(157 78 221 / ${a * 0.8})`);
          l.addColorStop(1, `rgb(233 220 255 / ${a})`);
          return l;
        };
        risco(ini, luz);
        for (const [w, a] of [[26, 0.05], [14, 0.09], [7, 0.18], [2.5, 1]] as const) {
          ctx.lineWidth = w;
          ctx.strokeStyle = g(a);
          ctx.stroke();
        }
      }
      for (let i = 0; i < N; i++) {
        const nx = px(i);
        if (nx < -40 || nx > W + 40) continue;
        const on = ease(luz, i - 0.06, i + 0.01);
        ctx.beginPath();
        ctx.arc(nx, y(i), 5, 0, Math.PI * 2);
        ctx.fillStyle = on > 0.5 ? '#e9dcff' : '#2b1d42';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(nx, y(i), 11 + 5 * on, 0, Math.PI * 2);
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = `rgb(184 128 255 / ${0.3 + 0.4 * on})`;
        ctx.stroke();
      }
      // a cabeça da luz: halo largo que ilumina o fundo e um núcleo claro
      for (const [r, a] of [[W * 0.34, 0.17], [H * 0.1, 0.3], [18, 0.95]] as const) {
        const l = ctx.createRadialGradient(lx, ly, 0, lx, ly, r);
        l.addColorStop(0, `rgb(${r < 30 ? '244 236 255' : '157 78 221'} / ${a})`);
        l.addColorStop(0.45, `rgb(${r < 30 ? '184 128 255' : '123 44 191'} / ${a * 0.36})`);
        l.addColorStop(1, 'rgb(123 44 191 / 0)');
        ctx.fillStyle = l;
        ctx.fillRect(lx - r, ly - r, r * 2, r * 2);
      }
    };

    const render = (self: ScrollTrigger) => {
      // t em telas: 0 = palco preso; negativo enquanto a seção sobe
      const t = (self.scroll() - self.start) / H - 1;
      const chega = ease(t, -0.72, -0.08);
      const v = Math.max(0, t) / PASSO;
      const i = Math.min(N - 1, Math.floor(v));
      const c = i >= N - 1 ? N - 1 : i + ease(v - i, 0.42, 1);
      const desce = ease(t, telas - 0.3, telas + 0.35);
      // o fio se dissolve enquanto a luz do Contato sobe, antes de o título dele se formar por cima
      canvas.style.opacity = (1 - ease(t, telas + 0.12, telas + 0.5)).toFixed(3);
      fio(c, t < 0 ? mix(-0.7, 0, chega) : c + 0.24 * desce);
      etapas.forEach((e, k) => {
        const entra = k === 0 ? lin(t, -0.55, -0.1) : lin(c, k - 0.66, k - 0.1);
        const sai = k < N - 1 ? ease(c, k + 0.12, k + 0.5) : 0;
        blur[k]![0]!.setProgress(lin(entra, 0, 0.85));
        blur[k]![1]!.setProgress(lin(entra, 0.25, 1));
        e.style.opacity = entra <= 0 ? '0' : (clamp01(entra * 3) * (1 - sai)).toFixed(3);
        // menos deslocamento que o fio: o texto fica num plano mais distante
        e.style.transform = `translate3d(${((k - Math.max(c, k === 0 ? 0 : c)) * W * 0.3).toFixed(1)}px,-50%,0)`;
        e.classList.toggle('is-acesa', c >= k - 0.1);
      });
    };
    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: render,
      onRefresh: (self) => {
        resize();
        render(self);
      },
    });
    return () => {
      st.kill();
      blur.flat().forEach((b) => b.revert());
      etapas.forEach((e) => (e.style.opacity = e.style.transform = ''));
      canvas.style.opacity = '';
      section.style.removeProperty('--processo-telas');
    };
  });

  mm.add('(max-width: 1023px)', () => {
    const blur = textos();
    let topos: number[] = [];
    let topo = 0;
    let alt = 1;
    const render = (self: ScrollTrigger) => {
      const H = window.innerHeight;
      const s = self.scroll();
      const luz = lin(s + H * 0.7, topo, topo + alt);
      lista.style.setProperty('--fio', luz.toFixed(4));
      etapas.forEach((e, k) => {
        const p = lin(s, topos[k]! - H * 0.94, topos[k]! - H * 0.68);
        blur[k]![0]!.setProgress(lin(p, 0, 0.8));
        blur[k]![1]!.setProgress(lin(p, 0.25, 1));
        e.classList.toggle('is-acesa', s + H * 0.7 >= topos[k]!);
      });
    };
    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: render,
      onRefresh: (self) => {
        const y = self.scroll();
        topos = etapas.map((e) => e.getBoundingClientRect().top + y);
        const r = lista.getBoundingClientRect();
        topo = r.top + y;
        alt = r.height;
        render(self);
      },
    });
    return () => {
      st.kill();
      blur.flat().forEach((b) => b.revert());
      lista.style.removeProperty('--fio');
    };
  });
  return () => mm.revert();
}
