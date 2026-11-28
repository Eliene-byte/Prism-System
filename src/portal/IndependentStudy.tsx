import { plan } from '../../shared/colecao/anuais/plano.mjs';
import plates from '../../shared/colecao/pranchas.json' with { type: 'json' };
import { bookHref, coverSrc, editions, getEdition, hasGames } from '../collection/catalog';
import type { EditionStudy } from '../collection/useEdition';
import { YearOptions } from '../collection/YearOptions';
import { Icon, type IconName } from '../components/Marks';
import { areaHref, navigate } from '../navigation';
import { libraryHref } from './catalog';
import './independent.css';

type Path = [IconName, string, string, string];
// This is a public path, not an anonymous enrolment. Browsing a year here
// does not change the user's school year or write to the school database.
export default function IndependentStudy({
  detail,
  study,
}: {
  detail: string;
  study: EditionStudy;
}) {
  const e = detail ? getEdition(detail) : study.selected,
    stage = e?.stage ?? 'all',
    page = e ? study.mark(e.id).page : null,
    image = (e?.cover ?? 'patos') as keyof typeof plates,
    plate = plates[image];
  const paths: Path[] = [
    e && hasGames(e)
      ? [
          'sprout',
          'Brincar com voz',
          'Contar, parear e completar padrões, no seu tempo.',
          bookHref(e.id, 'brincar'),
        ]
      : [
          'flask',
          e ? 'Experimentar na bancada' : 'Experimentar no laboratório',
          'Faça uma previsão e veja o que muda no modelo.',
          e ? bookHref(e.id, 'bancada') : areaHref('laboratorios'),
        ],
    [
      'play',
      'Explorar o acervo',
      'Assista a um filme ou abra uma atividade da sua etapa.',
      libraryHref('todas', stage),
    ],
    [
      'compass',
      'Praticar no Atlas',
      'Escolha uma habilidade e confira o que aprendeu.',
      areaHref('percurso', stage),
    ],
    [
      'spark',
      'Conversar com a IA',
      'Traga uma dúvida ou peça uma pista. Usar a IA é opcional.',
      areaHref('assistente'),
    ],
  ];
  return (
    <div className="portal-ui independent-room">
      <header className="portal-title">
        <span className="portal-kicker">BIBLIOTECA ABERTA / SISTEMA PRISMA</span>
        <h1>
          Estudo livre<span>.</span>
        </h1>
        <p>Escolha seu material e comece agora. Não é preciso ter conta, convite ou turma.</p>
      </header>
      <section className="free-volume" aria-labelledby="free-volume-title">
        <div className="free-copy">
          <span className="portal-kicker">
            <Icon name="book" size={15} /> LEITURA POR ANO
          </span>
          <label className="free-year">
            Qual ano você quer explorar?
            <select
              value={e?.id ?? 'todos'}
              onChange={(ev) => navigate('#/estudo-livre/' + ev.target.value)}
            >
              <option value="todos">Todos os anos</option>
              <YearOptions />
            </select>
          </label>
          <h2 id="free-volume-title">{e?.title ?? 'Coleção Expedições'}</h2>
          <p>
            {e
              ? `${e.label} · ${plan(e.id).total} páginas. ${e.focus}`
              : `São ${editions.length} livros, do Nível 1 ao Ensino Médio. Escolha seu ano acima ou visite a estante inteira.`}
          </p>
          <div className="free-actions">
            <a
              className="portal-button"
              href={e ? bookHref(e.id, study.resume(e)) : areaHref('livros')}
            >
              <Icon name="book" size={16} />
              {e ? (page ? `Retomar na página ${page}` : 'Começar a leitura') : 'Abrir a estante'}
            </a>
            {e && (
              <a className="portal-inline" href={bookHref(e.id)}>
                Ver sumário <Icon name="right" size={15} />
              </a>
            )}
          </div>
        </div>
        <figure className="free-plate">
          <img src={coverSrc(image)} alt={plate.alt} width={plate.width} height={plate.height} />
          <figcaption>
            <b>{plate.title}</b> · {plate.credit} · <a href={plate.file}>Arquivo</a> ·{' '}
            <a href={plate.licenseUrl}>{plate.license}</a>. {plate.change}
          </figcaption>
        </figure>
      </section>
      <section aria-labelledby="free-paths-title">
        <header className="portal-section-head">
          <div>
            <span className="portal-kicker">ALÉM DA LEITURA</span>
            <h2 id="free-paths-title">O que você quer fazer?</h2>
          </div>
        </header>
        <nav className="free-paths" aria-label="Caminhos de estudo individual">
          {paths.map(([icon, label, blurb, href]) => (
            <a key={icon} href={href}>
              <span className="free-symbol">
                <Icon name={icon} size={20} />
              </span>
              <div>
                <strong>{label}</strong>
                <p>{blurb}</p>
              </div>
              <Icon name="right" size={16} />
            </a>
          ))}
        </nav>
      </section>
      <aside className="free-foot">
        <Icon name="bookmark" size={20} />
        <div>
          <b>Seu progresso é individual.</b>
          <p>
            As páginas, anotações e práticas ficam neste navegador quando o armazenamento está
            disponível. Não viram notas ou entregas da turma.
          </p>
          <a className="portal-inline" href="#/trilha">
            Organizar minha trilha <Icon name="arrow" size={14} />
          </a>
        </div>
      </aside>
    </div>
  );
}
