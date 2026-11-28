import { ipcMain } from 'electron';
import { CANAIS, TODOS_OS_CANAIS } from '../../shared/canais';
import { ErroDeDominio, responder } from '../erros';
import type { Servicos } from '../services';
import type { ServicoCrud } from '../services/ServicoCrud';

interface CanaisCrud {
  readonly LISTAR: string;
  readonly OBTER: string;
  readonly CRIAR: string;
  readonly ATUALIZAR: string;
  readonly EXCLUIR: string;
}

/** Registra todos os canais: os implementados chamam services, o resto falha explicitamente. */
export function registrarHandlers(servicos: Servicos): void {
  const registrados = new Set<string>();

  function registrar<T>(canal: string, executar: (entrada: unknown) => T): void {
    ipcMain.handle(canal, (_evento: unknown, entrada: unknown) => responder(() => executar(entrada)));
    registrados.add(canal);
  }

  function registrarCrud<
    TDto extends { id: number },
    TCriar extends object,
    TAtualizar extends object
  >(
    canais: CanaisCrud,
    servico: ServicoCrud<TDto, TCriar, TAtualizar>
  ): void {
    registrar(canais.LISTAR, (entrada) => servico.listar(entrada));
    registrar(canais.OBTER, (entrada) => servico.obter(entrada));
    registrar(canais.CRIAR, (entrada) => servico.criar(entrada));
    registrar(canais.ATUALIZAR, (entrada) => servico.atualizar(entrada));
    registrar(canais.EXCLUIR, (entrada) => servico.excluir(entrada));
  }

  registrarCrud(CANAIS.ALUNO, servicos.alunos);
  registrarCrud(CANAIS.PROFESSOR, servicos.professores);
  registrarCrud(CANAIS.INSTRUMENTO, servicos.instrumentos);
  registrarCrud(CANAIS.INSTRUMENTO_ESTUDO, servicos.instrumentosEstudo);
  registrarCrud(CANAIS.TURMA, servicos.turmas);
  registrarCrud(CANAIS.MATRICULA, servicos.matriculas);
  registrarCrud(CANAIS.AULA, servicos.aulas);
  registrarCrud(CANAIS.MENSALIDADE, servicos.mensalidades);
  registrarCrud(CANAIS.PAGAMENTO, servicos.pagamentos);
  registrarCrud(CANAIS.EMPRESTIMO, servicos.emprestimos);
  registrarCrud(CANAIS.PRODUTO, servicos.produtos);
  registrarCrud(CANAIS.USUARIO, servicos.usuarios);

  registrar(CANAIS.AULA_STATUS.ALTERAR, (entrada) => servicos.aulas.alterarStatus(entrada));
  registrar(CANAIS.MENSALIDADE_NEGOCIO.CALCULAR_SALDO, (entrada) =>
    servicos.mensalidades.calcularSaldo(entrada)
  );
  registrar(CANAIS.MENSALIDADE_NEGOCIO.LISTAR_ATRASADAS, (entrada) =>
    servicos.mensalidades.listarAtrasadas(entrada)
  );
  registrar(CANAIS.EMPRESTIMO_NEGOCIO.DEVOLVER, (entrada) => servicos.emprestimos.devolver(entrada));
  registrar(CANAIS.EMPRESTIMO_NEGOCIO.LISTAR_ABERTOS, () => servicos.emprestimos.listarAbertos());
  registrar(CANAIS.PRODUTO_NEGOCIO.RECALCULAR_PRECO, (entrada) =>
    servicos.produtos.recalcularPreco(entrada)
  );

  // Substituído pela autenticação real na etapa 4.
  registrar(CANAIS.AUTH.SESSAO, () => null);

  for (const canal of TODOS_OS_CANAIS) {
    if (registrados.has(canal)) {
      continue;
    }
    registrar(canal, () => {
      throw new ErroDeDominio('INTERNO', `Canal ${canal} ainda não implementado.`);
    });
  }
}
