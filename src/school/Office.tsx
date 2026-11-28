import { useState } from 'react';
import { editions } from '../collection/catalog';
import { getStage, stages, type StageId } from '../content';
import { Icon } from '../components/Marks';
import { Blank, Box, Field, Heading } from './Shared';
import {
  classCaption,
  className,
  personName,
  roles,
  roster,
  type Act,
  type Campus,
  type Role,
} from './model';
export function Office({ s, act, busy }: { s: Campus; act: Act; busy: boolean }) {
  const [name, setName] = useState(''),
    [stage, setStage] = useState<StageId>('iniciais'),
    [year, setYear] = useState(''),
    [role, setRole] = useState<Role>('docente'),
    [target, setTarget] = useState(''),
    [person, setPerson] = useState(''),
    [destination, setDestination] = useState(''),
    [issued, setIssued] = useState(''),
    [copy, setCopy] = useState(''),
    [unlink, setUnlink] = useState(''),
    [withdraw, setWithdraw] = useState('');
  const pupils = s.people.filter((p) => p.role === 'estudante');
  const options = (r: Role) =>
    r === 'familia'
      ? pupils.map((p) => (
          <option value={p.id} key={p.id}>
            {p.name}
          </option>
        ))
      : s.classes.map((c) => (
          <option value={c.id} key={c.id}>
            {classCaption(c)}
          </option>
        ));
  const linked = s.people.find((p) => p.id === person);
  const invites = s.invites || [];
  return (
    <>
      <Heading kicker="SECRETARIA · COORDENAÇÃO" title="Turmas e vínculos">
        Abra turmas e distribua convites individuais. O código da escola para novos acessos é{' '}
        <b>{s.school.code}</b>.
      </Heading>
      <div className="campus-columns office-columns">
        <Box title="Abrir uma turma" label="LIVRO DE MATRÍCULA">
          <form
            className="campus-form"
            onSubmit={(e) => {
              e.preventDefault();
              void act('/turma', { name, stage, year }, () => setName(''));
            }}
          >
            <Field label="Nome da turma">
              <input
                required
                minLength={2}
                maxLength={64}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: 7º ano · Manhã"
              />
            </Field>
            <Field label="Etapa da turma">
              <select
                value={stage}
                onChange={(e) => {
                  setStage(e.target.value as StageId);
                  setYear('');
                }}
              >
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Ano do livro da turma">
              <select value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">Definir depois</option>
                {editions
                  .filter((b) => b.stage === stage)
                  .map((b) => (
                    <option value={b.id} key={b.id}>
                      {b.label} · {b.title}
                    </option>
                  ))}
              </select>
            </Field>
            <button className="btn btn-green" disabled={busy}>
              Criar turma <Icon name="plus" size={15} />
            </button>
          </form>
        </Box>
        <Box title="Emitir convite" label="VÁLIDO POR 7 DIAS">
          {s.school.demo ? (
            <Blank title="Você está na escola de exemplo.">
              Use “Personagem da demonstração” para alternar os quatro acessos. Em uma escola
              própria, a coordenação emite um convite de uso único por pessoa.
            </Blank>
          ) : (
            <form
              className="campus-form"
              onSubmit={(e) => {
                e.preventDefault();
                void act('/convite', { role, target }, (r) => {
                  setIssued(r.invite!);
                  setCopy('');
                });
              }}
            >
              <Field label="Função do convite">
                <select
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value as Role);
                    setTarget('');
                    setIssued('');
                  }}
                >
                  {(['docente', 'estudante', 'familia'] as Role[]).map((r) => (
                    <option key={r} value={r}>
                      {roles[r]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={role === 'familia' ? 'Estudante acompanhado' : 'Turma do convite'}>
                <select
                  value={target}
                  required
                  onChange={(e) => {
                    setTarget(e.target.value);
                    setIssued('');
                  }}
                >
                  <option value="">Selecione o vínculo</option>
                  {options(role)}
                </select>
              </Field>
              <button disabled={!target || busy} className="btn btn-green">
                Gerar convite
              </button>
              {issued && (
                <div className="issued-invite">
                  <Field label="Código de convite gerado">
                    <input readOnly value={issued} onFocus={(e) => e.target.select()} />
                  </Field>
                  <button
                    type="button"
                    className="text-link"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(issued);
                        setCopy('Copiado.');
                      } catch {
                        setCopy('Selecione e copie o código acima.');
                      }
                    }}
                  >
                    Copiar código
                  </button>{' '}
                  <small role="status">{copy}</small>
                  <p>
                    Entregue pelo canal da escola. O destinatário usa “Tenho um convite”. Este
                    código só aparece agora.
                  </p>
                </div>
              )}
            </form>
          )}
        </Box>
      </div>
      <div className="campus-section-gap">
        <Box title="Quadro de turmas" label="ENTURMAÇÃO">
          {s.classes.map((c) => (
            <details className="bank-detail" key={c.id}>
              <summary>
                <span>
                  <small>{getStage(c.stage).name}</small>
                  <strong>{c.name}</strong>
                </span>
                <span>{roster(s, c.id).length} estudante(s)</span>
              </summary>
              <div>
                <p>
                  <label>
                    Ano da coleção · {c.name}
                    <select
                      className="year-office"
                      value={c.year || ''}
                      disabled={busy}
                      onChange={(e) =>
                        void act('/turma-ano', { classId: c.id, year: e.target.value })
                      }
                    >
                      <option value="">Sem ano definido</option>
                      {editions
                        .filter((b) => b.stage === c.stage)
                        .map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.label} · {b.title}
                          </option>
                        ))}
                    </select>
                  </label>
                </p>
                <p>
                  <b>Docência:</b>{' '}
                  {s.people
                    .filter((p) => p.role === 'docente' && p.classIds.includes(c.id))
                    .map((p) => p.name)
                    .join(', ') || 'Ainda sem vínculo'}
                </p>
                <p>
                  <b>Estudantes:</b>{' '}
                  {roster(s, c.id)
                    .map((p) => p.name)
                    .join(', ') || 'Ainda sem matrícula'}
                </p>
              </div>
            </details>
          ))}
          {!s.classes.length && <Blank title="Nenhuma turma aberta." />}
        </Box>
      </div>
      <div className="campus-section-gap campus-columns">
        <Box title="Vincular quem já tem conta" label="VÍNCULO ADICIONAL">
          <form
            className="campus-form"
            onSubmit={(e) => {
              e.preventDefault();
              void act('/vincular', { person, target: destination }, () => {
                setPerson('');
                setDestination('');
              });
            }}
          >
            <Field label="Pessoa da escola">
              <select
                value={person}
                required
                onChange={(e) => {
                  setPerson(e.target.value);
                  setDestination('');
                }}
              >
                <option value="">Selecione</option>
                {s.people
                  .filter((p) => p.role !== 'coordenacao')
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {roles[p.role]}
                    </option>
                  ))}
              </select>
            </Field>
            {linked && (
              <Field
                label={linked.role === 'familia' ? 'Novo estudante acompanhado' : 'Nova turma'}
              >
                <select
                  value={destination}
                  required
                  onChange={(e) => setDestination(e.target.value)}
                >
                  <option value="">Selecione</option>
                  {options(linked.role)}
                </select>
              </Field>
            )}
            {linked && linked.role !== 'familia' && linked.classIds.length > 0 && (
              <div className="membership-actions">
                <b>Vínculos atuais</b>
                {linked.classIds.map((cid) => (
                  <div key={cid}>
                    <span>{className(s, cid)}</span>
                    {withdraw === linked.id + cid ? (
                      <>
                        <small>Retirar o acesso às publicações e conversas desta turma?</small>
                        <button className="text-link" type="button" onClick={() => setWithdraw('')}>
                          Manter vínculo
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          disabled={busy}
                          onClick={() =>
                            void act('/desvincular-turma', { person: linked.id, target: cid }, () =>
                              setWithdraw(''),
                            )
                          }
                        >
                          Confirmar saída da turma
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => setWithdraw(linked.id + cid)}
                      >
                        Retirar da turma
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            <button className="btn btn-outline" disabled={busy || !person || !destination}>
              Adicionar vínculo
            </button>
          </form>
        </Box>
        <Box title="Acompanhamento familiar" label="VÍNCULOS ATIVOS">
          {s.links.map((l) => (
            <div className="pending-person" key={l.parent + l.child}>
              <div>
                <strong>{personName(s, l.parent)}</strong>
                <p>Acompanha {personName(s, l.child)}</p>
              </div>
              {unlink === l.parent + l.child ? (
                <div className="link-actions">
                  <button className="text-link" onClick={() => setUnlink('')}>
                    Manter
                  </button>
                  <button
                    className="btn btn-outline"
                    disabled={busy}
                    onClick={() =>
                      void act('/desvincular-familia', { parent: l.parent, child: l.child }, () =>
                        setUnlink(''),
                      )
                    }
                  >
                    Confirmar retirada
                  </button>
                </div>
              ) : (
                <button className="text-link" onClick={() => setUnlink(l.parent + l.child)}>
                  Retirar vínculo
                </button>
              )}
            </div>
          ))}
          {!s.links.length && <Blank title="Nenhum vínculo familiar ativado." />}
        </Box>
      </div>
      {invites.length > 0 && (
        <div className="campus-section-gap">
          <Box title="Convites ainda não utilizados" label="SECRETARIA">
            {invites.map((i) => (
              <div className="pending-person" key={i.id}>
                <div>
                  <b>{roles[i.role]}</b>
                  <p>
                    {i.role === 'familia' ? personName(s, i.target) : className(s, i.target)} ·
                    vence em {new Date(i.expires).toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <button
                  disabled={busy}
                  className="text-link"
                  onClick={() => void act('/revogar', { id: i.id }, () => setIssued(''))}
                >
                  Revogar convite
                </button>
              </div>
            ))}
          </Box>
        </div>
      )}
    </>
  );
}
