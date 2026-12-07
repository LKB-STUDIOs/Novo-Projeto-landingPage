import { useState } from "react";
import { CATEGORIAS, PRODUTOS, type CategoriaId, type Produto } from "../data/catalogo";
import { brl } from "../lib/moeda";

export function precoDe(p: Produto): string {
  switch (p.modo) {
    case "bolo":
      return `${brl(p.precoKg)} o kg`;
    case "kit":
      return brl(p.preco);
    case "fixo": {
      const min = Math.min(...p.variantes.map((v) => v.preco));
      const max = Math.max(...p.variantes.map((v) => v.preco));
      return min === max ? brl(min) : `a partir de ${brl(min)}`;
    }
    case "unidade": {
      const min = Math.min(...p.variantes.map((v) => v.preco));
      const max = Math.max(...p.variantes.map((v) => v.preco));
      const cento = p.rotuloPreco.includes("cento");
      const txt = cento ? `${brl(min * 100)} o cento` : `${brl(min)} a unidade`;
      return min === max ? txt : `a partir de ${txt}`;
    }
  }
}

export function Cardapio({ onEscolher }: { onEscolher: (p: Produto) => void }) {
  const [cat, setCat] = useState<CategoriaId | "todos">("todos");
  const lista = PRODUTOS.filter((p) => cat === "todos" || p.cat === cat);

  return (
    <section className="secao" id="cardapio">
      <div className="secao-topo">
        <p className="etq">Cardápio</p>
        <h2>Escolha, personalize e <em>monte seu pedido</em></h2>
        <p className="sub">Tudo feito por encomenda. Adicione ao carrinho e finalize pelo WhatsApp com o pedido já escrito.</p>
      </div>

      <div className="abas" role="tablist" aria-label="Categorias">
        <button role="tab" aria-selected={cat === "todos"} className={cat === "todos" ? "on" : ""} onClick={() => setCat("todos")}>
          Tudo
        </button>
        {CATEGORIAS.map((c) => (
          <button key={c.id} role="tab" aria-selected={cat === c.id} className={cat === c.id ? "on" : ""} onClick={() => setCat(c.id)}>
            <span aria-hidden="true">{c.emoji}</span> {c.nome}
          </button>
        ))}
      </div>

      <div className="grade">
        {lista.map((p) => (
          <article className="card" key={p.id}>
            <button className="card-foto" onClick={() => onEscolher(p)} aria-label={`Escolher ${p.nome}`}>
              {p.fotos && p.fotos.length > 1 ? (
                <span className="trio">
                  {p.fotos.map((f) => (
                    <img key={f} src={`img/${f}.webp`} alt="" loading="lazy" width={320} height={320} />
                  ))}
                </span>
              ) : (
                <img src={`img/${p.foto}.webp`} alt={p.nome} loading="lazy" width={320} height={320} />
              )}
              {p.selo && <span className="selo">{p.selo}</span>}
            </button>
            <div className="card-corpo">
              <h3>{p.nome}</h3>
              <p>{p.desc}</p>
              <div className="card-rodape">
                <strong>{precoDe(p)}</strong>
                <button className="btn pequeno" onClick={() => onEscolher(p)}>
                  Escolher
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
