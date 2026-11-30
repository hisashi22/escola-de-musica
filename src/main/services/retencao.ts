import type { ContextoServicos } from './contexto';
import { subtrairAnos } from './relogio';

const ANOS_FINANCEIROS = 5;
const ANOS_LEMBRETES = 2;

export interface ResumoRetencao {
  readonly corteFinanceiro: string;
  readonly corteLembretes: string;
  readonly alunosAnonimizados: number;
  readonly lembretesExcluidos: number;
}

/**
 * Job interno de retenção. Não expõe canal IPC: roda no processo main na
 * inicialização e uma vez por dia. Registros financeiros são preservados como
 * totalizadores; o que é removido é a identificação do aluno.
 */
export class ServicoRetencao {
  constructor(private readonly ctx: ContextoServicos) {}

  executar(): ResumoRetencao {
    const hoje = this.ctx.relogio.hoje();
    const agoraIso = this.ctx.relogio.agoraIso();
    const corteFinanceiro = subtrairAnos(hoje, ANOS_FINANCEIROS);
    const corteLembretes = subtrairAnos(hoje, ANOS_LEMBRETES);
    const { alunos, lembretesLog } = this.ctx.repositorios;

    return alunos.transacionar(() => {
      let alunosAnonimizados = 0;
      for (const aluno of alunos.listarParaAnonimizacao(corteFinanceiro)) {
        if (alunos.anonimizar(aluno.id, agoraIso)) {
          alunosAnonimizados += 1;
        }
      }
      const lembretesExcluidos = lembretesLog.excluirAte(corteLembretes);
      return {
        corteFinanceiro,
        corteLembretes,
        alunosAnonimizados,
        lembretesExcluidos
      };
    });
  }
}
