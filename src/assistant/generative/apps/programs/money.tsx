import { Bars, Curve, Metric, brl, fmt, nums, type Programs } from '../kit';
const cents = (x: number) => Math.round(x * 100);
export default {
  desconto({ v }) {
    const [p, a, b] = nums(v),
      fator = (1 - a / 100) * (1 - b / 100),
      final = p * fator;
    return (
      <>
        <Metric
          label="Preço final"
          value={brl(final)}
          note={`Desconto efetivo de ${fmt(100 * (1 - fator))}%. Você economiza ${brl(p - final)}.`}
        />
        <Bars
          rows={[
            ['Original', p],
            ['Após o primeiro', p * (1 - a / 100)],
            ['Final', final],
          ]}
          format={brl}
        />
      </>
    );
  },
  preco_por_quilo({ v }) {
    const [a, g, b, h] = nums(v),
      x = (a * 1000) / g,
      y = (b * 1000) / h;
    return (
      <>
        <Metric
          label="Menor preço por quilo"
          value={Math.abs(x - y) < 1e-9 ? 'Mesmo preço' : x < y ? 'Pacote A' : 'Pacote B'}
          note={`Diferença de ${brl(Math.abs(x - y))} por kg.`}
        />
        <Bars
          rows={[
            ['A · R$/kg', x],
            ['B · R$/kg', y],
          ]}
          format={brl}
        />
      </>
    );
  },
  juros_compostos({ v }) {
    const [capital, aporte, r, meses] = nums(v),
      saldos = [capital];
    for (let m = 1; m <= meses; m++) saldos.push(saldos[m - 1] * (1 + r / 100) + aporte);
    const final = saldos[meses],
      pago = capital + aporte * meses;
    return (
      <>
        <Metric
          label="Saldo estimado"
          value={brl(final)}
          note={`Total depositado: ${brl(pago)}. Rendimento: ${brl(final - pago)}.`}
        />
        <Curve ys={saldos} caption={`Saldo em reais · do mês 0 ao mês ${meses}`} />
      </>
    );
  },
  orcamento({ v }) {
    const [r, f, x, p] = nums(v),
      saldo = (cents(r) - cents(f) - cents(x) - cents(p)) / 100;
    return (
      <>
        <Metric
          label={saldo < 0 ? 'Falta cobrir' : 'Saldo disponível'}
          value={brl(Math.abs(saldo))}
          note={`Total destinado: ${brl(f + x + p)} de ${brl(r)}.`}
        />
        <Bars
          rows={[
            ['Fixos', f],
            ['Variáveis', x],
            ['Reserva', p],
          ]}
          format={brl}
        />
      </>
    );
  },
  meta_poupanca({ v }) {
    const [m, s, a] = nums(v),
      falta = Math.max(0, cents(m) - cents(s)),
      n = a ? Math.ceil(falta / cents(a)) : 0;
    return (
      <>
        <Metric
          label="Tempo para a meta"
          value={!falta ? 'Meta alcançada' : a ? `${n} ${n === 1 ? 'mês' : 'meses'}` : 'Sem aporte'}
          note={`Restam ${brl(falta / 100)}. ${a && falta ? `Último depósito necessário: ${brl((falta - cents(a) * (n - 1)) / 100)}.` : 'O cálculo não inclui juros.'}`}
        />
        <Bars
          rows={[
            ['Guardado', s],
            ['Meta', m],
          ]}
          format={brl}
        />
      </>
    );
  },
  parcelamento({ v }) {
    const [preco, n, p] = nums(v),
      total = n * p,
      dif = total - preco;
    return (
      <>
        <Metric
          label="Menor desembolso"
          value={Math.abs(dif) < 1e-8 ? 'Totais iguais' : dif > 0 ? 'À vista' : 'Parcelado'}
          note={`${n} × ${brl(p)} = ${brl(total)}. Diferença: ${brl(Math.abs(dif))}.`}
        />
        <Bars
          rows={[
            ['À vista', preco],
            ['Parcelado', total],
          ]}
          format={brl}
        />
      </>
    );
  },
  ponto_equilibrio({ v }) {
    const [fixo, custo, preco] = nums(v),
      m = cents(preco) - cents(custo);
    return (
      <Metric
        label="Vendas para cobrir os custos"
        value={
          fixo === 0
            ? '0 unidades'
            : m <= 0
              ? 'Não há equilíbrio'
              : `${fmt(Math.ceil(cents(fixo) / m))} unidades`
        }
        note={`Margem por unidade: ${brl(m / 100)}. ${m > 0 ? 'Quantidade = custo fixo ÷ margem, arredondada para cima.' : 'Vender mais não gera margem para cobrir custos fixos.'}`}
      />
    );
  },
  cambio_manual({ v }) {
    const [d, t, p] = nums(v),
      base = d * t;
    return (
      <>
        <Metric
          label="Custo em reais"
          value={brl(base * (1 + p / 100))}
          note={`Taxa usada: R$ ${fmt(t, 4)} por dólar. Não é uma cotação de mercado.`}
        />
        <Bars
          rows={[
            ['Conversão', base],
            ['Tarifa', (base * p) / 100],
          ]}
          format={brl}
        />
      </>
    );
  },
  poder_compra({ v }) {
    const [p, r, n] = nums(v),
      ys = Array.from({ length: n + 1 }, (_, i) => p / (1 + r / 100) ** i);
    return (
      <>
        <Metric
          label="Poder de compra em reais de hoje"
          value={brl(ys[n])}
          note={`Em ${n} anos, ${brl(p)} nominais comprariam o equivalente a ${brl(ys[n])} hoje.`}
        />
        <Curve ys={ys} caption={`Valor real · ano 0 ao ano ${n}`} />
      </>
    );
  },
  frete_gratis({ v }) {
    const [c, m, f] = nums(v),
      resta = Math.max(0, m - c),
      pagar = c + (resta ? f : 0),
      completar = c + resta;
    return (
      <>
        <Metric
          label="Falta para frete grátis"
          value={brl(resta)}
          note={
            !resta
              ? 'Seu carrinho já atingiu o mínimo.'
              : `Completar custa ${brl(completar)}; levar só o carrinho com frete custa ${brl(pagar)}.`
          }
        />
        <Bars
          rows={[
            ['Carrinho + frete', pagar],
            ['Completar mínimo', completar],
          ]}
          format={brl}
        />
      </>
    );
  },
} satisfies Programs<'money'>;
