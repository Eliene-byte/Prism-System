import { getStage, type StageId } from '../content';
import { Icon, type IconName } from '../components/Marks';
import { Back, Heading } from './Shared';
import { schoolHref, type Work } from './model';

export type PlanSeed = Pick<
  Work,
  'title' | 'plan' | 'resource' | 'chapter' | 'place' | 'kind' | 'sequence'
> & { stage?: StageId; classId?: string; items: { id: string; points: number }[] };
type Template = PlanSeed & { slug: string; tag: string; icon: IconName; stage: StageId };
export const templates: Template[] = [
  {
    slug: 'mao-na-massa',
    tag: 'Mão na massa',
    icon: 'flask',
    stage: 'iniciais',
    kind: 'tarefa',
    place: 'sala',
    chapter: 'medidas',
    resource: '',
    title: 'Dois canteiros, uma superfície',
    plan: 'Em dupla, desenhem dois canteiros com a mesma área. Testem cada desenho no laboratório e anotem a medida da cerca. No registro individual, expliquem por que cobrir e contornar não são a mesma operação. Critério: comparar os dois desenhos usando medidas e unidades.',
    sequence: ['filme-medidas', 'horta', 'pratica-medidas'],
    items: [
      { id: 'p1', points: 2 },
      { id: 'p2', points: 3 },
    ],
  },
  {
    slug: 'pesquisa',
    tag: 'Pesquisa de campo',
    icon: 'sprout',
    stage: 'iniciais',
    kind: 'tarefa',
    place: 'projeto',
    chapter: '',
    resource: '',
    title: 'Um inventário de folhas do pátio',
    plan: 'Observe, sem arrancar, duas folhas do pátio ou use as ilustrações do caderno. Registre borda, forma e tamanho. Troque o registro com outra dupla: é possível identificar qual folha foi descrita? Entregue uma descrição verificável e conte como mediu. Critério: separar observação e opinião e indicar a unidade de medida.',
    sequence: ['folhas', 'filme-folhas'],
    items: [
      { id: 'p7', points: 3 },
      { id: 'p5', points: 2 },
    ],
  },
  {
    slug: 'estudo-dirigido',
    tag: 'Estudo dirigido',
    icon: 'compass',
    stage: 'finais',
    kind: 'tarefa',
    place: 'casa',
    chapter: 'terra',
    resource: '',
    title: 'Um dia visto do espaço',
    plan: 'Antes do filme, preveja o que acontece a uma cidade depois de um quarto de volta da Terra. Observe o modelo, teste sua hipótese na bancada e compare o resultado com sua previsão. Na resposta, indique o que gira e qual referência foi mantida fixa.',
    sequence: ['terra', 'filme-terra', 'rotacao'],
    items: [
      { id: 'f1', points: 2 },
      { id: 'f2', points: 3 },
    ],
  },
  {
    slug: 'rotina-de-pensamento',
    tag: 'Rotina de pensamento',
    icon: 'lamp',
    stage: 'finais',
    kind: 'tarefa',
    place: 'sala',
    chapter: 'terra',
    resource: '',
    title: 'O que vi, o que penso, o que mudou',
    plan: 'Em três registros, separe observação, interpretação e revisão. Inicie com sua previsão; use a bancada para investigar. Volte à primeira resposta no fim, antes de entregar, e diga qual evidência sustenta sua explicação.',
    sequence: ['filme-terra', 'rotacao'],
    items: [
      { id: 'rp1', points: 2 },
      { id: 'rp2', points: 3 },
      { id: 'rp3', points: 3 },
    ],
  },
  {
    slug: 'aula-dialogada',
    tag: 'Aula dialogada',
    icon: 'sun',
    stage: 'medio',
    kind: 'aula',
    place: 'sala',
    chapter: '',
    resource: '',
    title: 'De onde vêm as cores do prisma?',
    plan: 'Antes de mostrar o filme, recolha hipóteses sobre a origem das cores. Faça uma pausa na cena da primeira face do prisma. Em pequenos grupos, comparem trajetórias e expliquem o que muda na saída. Finalizem com um esquema e uma pergunta ainda aberta para a próxima aula.',
    sequence: ['filme-luz', 'luz', 'pratica-luz'],
    items: [],
  },
];
export function templateFor(slug: string) {
  return templates.find((t) => t.slug === slug);
}
export function LessonStudio() {
  return (
    <div className="portal-ui">
      <Back to="planejar">Voltar ao planejamento</Back>
      <Heading kicker="OFICINA DOCENTE · MODELOS PRISMA" title="Modelos de planejamento">
        Escolha um ponto de partida. Revise os passos, a turma, as datas e as questões antes de
        publicar.
      </Heading>
      <div className="template-grid">
        {templates.map((t, i) => (
          <article className={'template-card template-' + i} key={t.slug}>
            <header>
              <span>
                <Icon name={t.icon} size={18} />
                {t.tag}
              </span>
              <small>0{i + 1}</small>
            </header>
            <p className="template-stage">
              {getStage(t.stage).name} · {t.kind === 'aula' ? 'Plano de aula' : 'Tarefa'}
            </p>
            <h2>{t.title}</h2>
            <p>{t.plan}</p>
            <footer>
              <small>
                {t.sequence?.length} passos ·{' '}
                {t.items.length ? t.items.length + ' questões' : 'sem nota'}
              </small>
              <a className="portal-inline" href={schoolHref('modelo/' + t.slug)}>
                Usar modelo <Icon name="arrow" size={15} />
              </a>
            </footer>
          </article>
        ))}
      </div>
    </div>
  );
}
