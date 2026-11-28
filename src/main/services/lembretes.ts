import {
  listarLembretesSchema,
  processarLembretesSchema
} from '../../shared/schemas';
import type {
  RegistroLembreteDTO,
  ResumoLembretesDTO,
  StatusLembrete
} from '../../shared/tipos';
import { paraErroApp } from '../erros';
import type { ServicoAlunos } from './cadastros';
import type { ContextoServicos } from './contexto';
import { somarDias } from './relogio';

const STATUS_TERMINAL: readonly StatusLembrete[] = ['enviado', 'dry_run'];

/** Agendador executado no processo main: aula de amanhã, no máximo um envio por par. */
export class ServicoLembretes {
  constructor(
    private readonly ctx: ContextoServicos,
    private readonly alunos: ServicoAlunos
  ) {}

  async processarAmanha(entrada: unknown = undefined): Promise<ResumoLembretesDTO> {
    const opcoes = entrada === undefined ? {} : entrada;
    const { dryRun } = processarLembretesSchema.parse(opcoes);
    const usarDryRun = dryRun ?? this.ctx.dryRunLembrete;
    const amanha = somarDias(this.ctx.relogio.hoje(), 1);

    const turmas = new Map(
      this.ctx.repositorios.turmas.listar().map((turma) => [turma.id, turma])
    );
    const aulas = this.ctx.repositorios.aulas
      .listar()
      .filter(
        (aula) =>
          aula.data === amanha && (aula.status === 'agendada' || aula.status === 'reposicao')
      );

    const turmaIds = new Set(aulas.map((aula) => aula.turmaId));
    const matriculasAtivas = this.ctx.repositorios.matriculas
      .listar()
      .filter((matricula) => matricula.ativa && turmaIds.has(matricula.turmaId));
    const alunoIds = new Set(matriculasAtivas.map((matricula) => matricula.alunoId));
    const alunos = this.ctx.repositorios.alunos
      .listar()
      .filter((aluno) => alunoIds.has(aluno.id));
    const matriculado = new Set(
      matriculasAtivas.map((matricula) => `${matricula.turmaId}:${matricula.alunoId}`)
    );
    const elegiveis = new Set(this.alunos.listarElegiveisLembrete().map((aluno) => aluno.id));

    const resumo: ResumoLembretesDTO = {
      processadas: 0,
      enviadas: 0,
      falhas: 0,
      puladas: 0,
      dryRun: usarDryRun
    };

    for (const aula of aulas) {
      const turma = turmas.get(aula.turmaId);
      const texto = `Lembrete: sua aula de ${turma?.nome ?? 'música'} é amanhã (${amanha}) às ${aula.horario}. Confirme sua presença respondendo esta mensagem.`;

      for (const aluno of alunos) {
        if (!matriculado.has(`${aula.turmaId}:${aluno.id}`)) {
          continue;
        }

        const registro = this.ctx.repositorios.lembretesLog.obterPorAulaEAluno(
          aula.id,
          aluno.id
        );
        if (registro && STATUS_TERMINAL.includes(registro.status)) {
          resumo.puladas += 1;
          continue;
        }
        const tentativas = (registro?.tentativas ?? 0) + 1;
        if (registro?.status === 'falhou' && tentativas > this.ctx.maxTentativasLembrete) {
          resumo.puladas += 1;
          continue;
        }

        if (!elegiveis.has(aluno.id) || !aluno.telegramChatId) {
          this.registrar(aula.id, aluno.id, 'pulado', tentativas, undefined, 'Sem consentimento');
          resumo.puladas += 1;
          continue;
        }

        resumo.processadas += 1;
        try {
          const envio = await this.ctx.integracoes.mensageria.executar({
            chatId: aluno.telegramChatId,
            texto,
            dryRun: usarDryRun
          });
          const status: StatusLembrete = envio.status === 'dry_run' ? 'dry_run' : 'enviado';
          this.registrar(
            aula.id,
            aluno.id,
            status,
            tentativas,
            status === 'enviado' ? this.ctx.relogio.agoraIso() : undefined
          );
          resumo.enviadas += 1;
        } catch (erro: unknown) {
          const codigo = paraErroApp(erro).codigo;
          this.registrar(
            aula.id,
            aluno.id,
            'falhou',
            tentativas,
            undefined,
            `Falha na integração: ${codigo}`
          );
          resumo.falhas += 1;
        }
      }
    }

    // `usarDryRun` pode vir da config ou do chamador; o adaptador já recebeu a diretriz.
    return resumo;
  }

  listar(entrada: unknown = undefined): RegistroLembreteDTO[] {
    const { aulaId } = listarLembretesSchema.parse(entrada ?? {});
    const registros = this.ctx.repositorios.lembretesLog.listar();
    return aulaId === undefined ? registros : registros.filter((item) => item.aulaId === aulaId);
  }

  private registrar(
    aulaId: number,
    alunoId: number,
    status: StatusLembrete,
    tentativas: number,
    enviadoEm?: string,
    detalhes?: string
  ): void {
    this.ctx.repositorios.lembretesLog.registrar({
      aulaId,
      alunoId,
      canal: 'telegram',
      status,
      tentativas,
      ...(enviadoEm === undefined ? {} : { enviadoEm }),
      ...(detalhes === undefined ? {} : { detalhes })
    });
  }
}
