"use client";

// Visualização em Lista ou Cartas nas abas da ficha (Ações, Habilidades, Inventário).
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { Carta, type ModeloCarta } from "./carta";
import { ModalCarta } from "./modal-carta";
import { AlternarTemaCartas } from "./tema-cartas";
import "./na-ficha.css";

export type Visao = "lista" | "cartas";

// Modo global Lista ou Cartas nas abas da ficha; lembrado neste navegador.
const CHAVE_VISAO = "rpgo:visao";
const ouvintesVisao = new Set<() => void>();

function lerVisao(): Visao {
  try {
    return localStorage.getItem(CHAVE_VISAO) === "cartas" ? "cartas" : "lista";
  } catch {
    return "lista";
  }
}

export function useVisao(): [Visao, (v: Visao) => void] {
  const visao = useSyncExternalStore(
    (avisar) => {
      ouvintesVisao.add(avisar);
      return () => ouvintesVisao.delete(avisar);
    },
    lerVisao,
    () => "lista" as Visao,
  );
  const mudar = (v: Visao) => {
    try {
      localStorage.setItem(CHAVE_VISAO, v);
    } catch {}
    ouvintesVisao.forEach((f) => f());
  };
  return [visao, mudar];
}

export function AlternarVisao({ visao, onVisao }: { visao: Visao; onVisao: (v: Visao) => void }) {
  return (
    <>
    {visao === "cartas" && <AlternarTemaCartas />}
    <div className="visao-alternar" role="group" aria-label="Visualização">
      <button type="button" aria-pressed={visao === "lista"} onClick={() => onVisao("lista")} title="Lista">
        <i className="fas fa-list" /> Lista
      </button>
      <button type="button" aria-pressed={visao === "cartas"} onClick={() => onVisao("cartas")} title="Cartas">
        <i className="fas fa-clone" /> Cartas
      </button>
    </div>
    </>
  );
}

// O que a aba guarda pra abrir o modal: a carta e o botão de usar dela.
export type CartaAberta = {
  carta: ModeloCarta;
  usar?: { onUsar: () => void; desabilitado?: boolean; titulo?: string; rotulo?: string; icone?: string };
  onEditar?: () => void;
};

export function ModalCartaFicha({
  aberta,
  onFechar,
  onNavegar,
}: {
  aberta: CartaAberta | null;
  onFechar: () => void;
  onNavegar?: (passo: number) => void;
}) {
  if (!aberta) return null;
  const { carta, usar, onEditar } = aberta;
  return (
    <ModalCarta
      carta={carta}
      onFechar={onFechar}
      onNavegar={onNavegar}
      acoes={
        <>
          {usar && (
            <button
              className="primario"
              disabled={usar.desabilitado}
              title={usar.titulo}
              onClick={() => {
                onFechar();
                usar.onUsar();
              }}
            >
              <i className={`fas ${usar.icone ?? "fa-play"}`} /> {usar.rotulo ?? "Usar"}
            </button>
          )}
          {onEditar && (
            <button
              onClick={() => {
                onFechar();
                onEditar();
              }}
            >
              <i className="fas fa-edit" /> Editar
            </button>
          )}
        </>
      }
    />
  );
}

// Uma carta na grade: clicar abre o modal; embaixo, os botões da ficha.
export function CartaNaGrade({
  carta,
  onAbrir,
  rodape,
  travada,
  reordenar,
}: {
  carta: ModeloCarta;
  onAbrir: () => void;
  rodape?: ReactNode;
  travada?: boolean;
  reordenar?: { item: object; alca: object; vaga: string };
}) {
  return (
    <div
      className={`ficha-carta${travada ? " ficha-carta-travada" : ""}${reordenar ? ` com-alca${reordenar.vaga}` : ""}`}
      {...(reordenar?.item ?? {})}
    >
      <div
        role="button"
        tabIndex={0}
        className="ficha-carta-clique"
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest(".desc-chip")) onAbrir();
        }}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onAbrir();
          }
        }}
      >
        <Carta carta={carta} interativa style={{ "--escala": 0.68 } as CSSProperties} />
      </div>
      {(rodape || reordenar) && (
        <div className="ficha-carta-rodape">
          {reordenar && (
            <button
              type="button"
              className="ficha-carta-icone ficha-carta-alca"
              title="Arraste para reordenar (ou use as setas)"
              aria-label={`Reordenar ${carta.titulo}`}
              {...reordenar.alca}
            >
              <i className="fas fa-grip-vertical" />
            </button>
          )}
          {rodape}
        </div>
      )}
    </div>
  );
}

export type ItemMenuCarta = {
  rotulo: string;
  icone: string;
  onClick: () => void;
  perigo?: boolean;
  ativo?: boolean;
};

// Menu discreto "⋯" no rodapé da carta para ações secundárias (duplicar, favoritar, apagar).
export function MenuCarta({ itens, titulo = "Mais ações" }: { itens: ItemMenuCarta[]; titulo?: string }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    function fechar(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
    }
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }
    document.addEventListener("mousedown", fechar);
    window.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fechar);
      window.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  if (itens.length === 0) return null;

  return (
    <div ref={ref} className="ficha-carta-menu">
      <button
        type="button"
        className="ficha-carta-icone"
        title={titulo}
        aria-label={titulo}
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
      >
        <i className="fas fa-ellipsis-h" />
      </button>
      {aberto && (
        <div className="ficha-carta-popover" role="menu">
          {itens.map((it) => (
            <button
              key={it.rotulo}
              type="button"
              role="menuitem"
              className={`${it.perigo ? "perigo " : ""}${it.ativo ? "ativo" : ""}`.trim() || undefined}
              onClick={() => {
                setAberto(false);
                it.onClick();
              }}
            >
              <i className={`fas ${it.icone}`} /> {it.rotulo}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
