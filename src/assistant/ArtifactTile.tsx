import { Icon } from '../components/Marks';
import { formats, type Artifact } from './artifacts';
export function ArtifactTile({ art, open }: { art: Artifact; open: () => void }) {
  const f = formats[art.tipo];
  return (
    <button className="artifact-tile" onClick={open}>
      <span className={'artifact-thumb tint-' + art.cor}>
        <Icon name={f.icon} size={23} />
      </span>
      <span>
        <small>
          {f.label} · {art.blocos.length} {art.blocos.length === 1 ? 'parte' : 'partes'}
        </small>
        <b>
          <span className="sr-only">Abrir artefato: </span>
          {art.titulo}
        </b>
      </span>
      <Icon name="diagonal" size={16} />
    </button>
  );
}
