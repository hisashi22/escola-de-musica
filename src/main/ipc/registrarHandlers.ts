import { ipcMain } from 'electron';
import { CANAIS, TODOS_OS_CANAIS } from '../../shared/canais';
import type { UsuarioDTO } from '../../shared/tipos';
import { ErroDeDominio, responder, responderAsync } from '../erros';
import { EscopoService } from '../seguranca/escopo';
import type { Acao, Recurso } from '../seguranca/permissoes';
import type { GerenciadorSessoes } from '../seguranca/sessao';
import type { Servicos } from '../services';
import type { ServicoCrud } from '../services/ServicoCrud';

/** Interface mínima para permitir testar os handlers sem subprocesso Electron. */
export interface RegistradorIpc {
  handle(canal: string, ouvinte: (evento: unknown, entrada: unknown) => unknown): void;
}

interface Regra {
  readonly acao: Acao;
  readonly recurso: Recurso;
}

interface CanaisCrud {
  readonly LISTAR: string;
  readonly OBTER: string;
  readonly CRIAR: string;
  readonly ATUALIZAR: string;
  readonly EXCLUIR: string;
}

function idDoEvento(evento: unknown): number {
  if (typeof evento !== 'object' || evento === null || !('sender' in evento)) {
    throw new ErroDeDominio('INTERNO', 'Evento IPC inválido.');
  }
  const sender: unknown = (evento as { sender: unknown }).sender;
  if (typeof sender !== 'object' || sender === null || !('id' in sender)) {
    throw new ErroDeDominio('INTERNO', 'Remetente IPC inválido.');
  }
  const id: unknown = (sender as { id: unknown }).id;
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
    throw new ErroDeDominio('INTERNO', 'Identificador de remetente inválido.');
  }
  return id;
}

function idDoUsuario(usuario: UsuarioDTO | undefined): number {
  if (!usuario) {
    throw new ErroDeDominio('NAO_AUTENTICADO', 'Sessão necessária para esta operação.');
  }
  return usuario.id;
}

/**
 * Registra todos os canais. Fora de auth, nenhum handler roda sem sessão válida
 * e autorização RBAC; o escopo de professor é aplicado antes e depois do service.
 */
export function registrarHandlers(
  servicos: Servicos,
  sessoes: GerenciadorSessoes,
  registrador: RegistradorIpc = ipcMain
): void {
  const registrados = new Set<string>();
  const escopo = new EscopoService(servicos.repositorios);

  function registrar<T>(
    canal: string,
    regra: Regra | null,
    executar: (entrada: unknown, usuario: UsuarioDTO | undefined, webContentsId: number) => T
  ): void {
    registrador.handle(canal, (evento: unknown, entrada: unknown) =>
      responder(() => {
        const id = idDoEvento(evento);
        if (regra === null) {
          return executar(entrada, undefined, id);
        }
        const usuario = sessoes.exigir(id, regra.acao, regra.recurso);
        // Listagens são filtradas pelo escopo; não há id alvo na entrada.
        if (regra.acao !== 'listar') {
          escopo.verificar(usuario, regra.recurso, entrada, regra.acao);
        }
        const resultado = executar(entrada, usuario, id);
        return escopo.filtrar(usuario, regra.recurso, resultado);
      })
    );
    registrados.add(canal);
  }

  /** Mesmas regras do `registrar`, para handlers que chamam APIs externas. */
  function registrarAsync<T>(
    canal: string,
    regra: Regra,
    executar: (entrada: unknown, usuario: UsuarioDTO, webContentsId: number) => Promise<T>
  ): void {
    registrador.handle(canal, (evento: unknown, entrada: unknown) =>
      responderAsync(async () => {
        const id = idDoEvento(evento);
        const usuario = sessoes.exigir(id, regra.acao, regra.recurso);
        if (regra.acao !== 'listar') {
          escopo.verificar(usuario, regra.recurso, entrada, regra.acao);
        }
        const resultado = await executar(entrada, usuario, id);
        return escopo.filtrar(usuario, regra.recurso, resultado);
      })
    );
    registrados.add(canal);
  }

  function registrarCrud<
    TDto extends { id: number },
    TCriar extends object,
    TAtualizar extends object
  >(
    canais: CanaisCrud,
    servico: ServicoCrud<TDto, TCriar, TAtualizar>,
    recurso: Recurso
  ): void {
    registrar(canais.LISTAR, { acao: 'listar', recurso }, (entrada) => servico.listar(entrada));
    registrar(canais.OBTER, { acao: 'obter', recurso }, (entrada) => servico.obter(entrada));
    registrar(canais.CRIAR, { acao: 'criar', recurso }, (entrada) => servico.criar(entrada));
    registrar(canais.ATUALIZAR, { acao: 'editar', recurso }, (entrada) =>
      servico.atualizar(entrada)
    );
    registrar(canais.EXCLUIR, { acao: 'excluir', recurso }, (entrada) => servico.excluir(entrada));
  }

  function registrarNaoImplementado(canal: string, regra: Regra): void {
    registrar(canal, regra, () => {
      throw new ErroDeDominio('INTERNO', `Canal ${canal} ainda não implementado nesta etapa.`);
    });
  }

  registrar(CANAIS.AUTH.LOGIN, null, (entrada, _usuario, id) => sessoes.login(id, entrada));
  registrar(CANAIS.AUTH.LOGOUT, null, (_entrada, _usuario, id) => sessoes.logout(id));
  registrar(CANAIS.AUTH.SESSAO, null, (_entrada, _usuario, id) => sessoes.sessao(id));

  registrarCrud(CANAIS.ALUNO, servicos.alunos, 'aluno');
  registrarCrud(CANAIS.PROFESSOR, servicos.professores, 'professor');
  registrarCrud(CANAIS.INSTRUMENTO, servicos.instrumentos, 'instrumento');
  registrarCrud(CANAIS.INSTRUMENTO_ESTUDO, servicos.instrumentosEstudo, 'instrumentoEstudo');
  registrarCrud(CANAIS.TURMA, servicos.turmas, 'turma');
  registrarCrud(CANAIS.MATRICULA, servicos.matriculas, 'matricula');
  registrarCrud(CANAIS.AULA, servicos.aulas, 'aula');
  registrarCrud(CANAIS.MENSALIDADE, servicos.mensalidades, 'mensalidade');
  registrarCrud(CANAIS.PAGAMENTO, servicos.pagamentos, 'pagamento');
  registrarCrud(CANAIS.EMPRESTIMO, servicos.emprestimos, 'emprestimo');
  registrarCrud(CANAIS.PRODUTO, servicos.produtos, 'produto');
  registrarCrud(CANAIS.USUARIO, servicos.usuarios, 'usuario');

  registrar(CANAIS.AULA_STATUS.ALTERAR, { acao: 'editar', recurso: 'aula' }, (entrada) =>
    servicos.aulas.alterarStatus(entrada)
  );
  registrar(
    CANAIS.MENSALIDADE_NEGOCIO.CALCULAR_SALDO,
    { acao: 'listar', recurso: 'mensalidade' },
    (entrada) => servicos.mensalidades.calcularSaldo(entrada)
  );
  registrar(
    CANAIS.MENSALIDADE_NEGOCIO.LISTAR_ATRASADAS,
    { acao: 'listar', recurso: 'mensalidade' },
    (entrada) => servicos.mensalidades.listarAtrasadas(entrada)
  );
  registrar(
    CANAIS.MENSALIDADE_NEGOCIO.CANCELAR,
    { acao: 'cancelar', recurso: 'mensalidade' },
    (entrada, usuario) => servicos.mensalidades.cancelar(entrada, idDoUsuario(usuario))
  );
  registrar(
    CANAIS.PAGAMENTO_NEGOCIO.ESTORNAR,
    { acao: 'estornar', recurso: 'pagamento' },
    (entrada, usuario) => servicos.pagamentos.estornar(entrada, idDoUsuario(usuario))
  );
  registrar(CANAIS.EMPRESTIMO_NEGOCIO.DEVOLVER, { acao: 'editar', recurso: 'emprestimo' }, (entrada) =>
    servicos.emprestimos.devolver(entrada)
  );
  registrar(
    CANAIS.EMPRESTIMO_NEGOCIO.LISTAR_ABERTOS,
    { acao: 'listar', recurso: 'emprestimo' },
    () => servicos.emprestimos.listarAbertos()
  );
  registrar(
    CANAIS.PRODUTO_NEGOCIO.RECALCULAR_PRECO,
    { acao: 'editar', recurso: 'produto' },
    (entrada) => servicos.produtos.recalcularPreco(entrada)
  );
  registrarAsync(
    CANAIS.PRODUTO_NEGOCIO.APLICAR_COTACAO,
    { acao: 'editar', recurso: 'produto' },
    (entrada) => servicos.produtos.aplicarCotacao(entrada, servicos.adaptadores.cotacao)
  );

  registrarAsync(CANAIS.CEP.CONSULTAR, { acao: 'consultar', recurso: 'cep' }, (entrada) =>
    servicos.integracoes.consultarCep(entrada)
  );
  registrarAsync(
    CANAIS.COTACAO.CONSULTAR,
    { acao: 'consultar', recurso: 'cotacao' },
    (entrada) => servicos.integracoes.consultarCotacao(entrada)
  );
  registrarAsync(CANAIS.TRADUCAO.TRADUZIR, { acao: 'traduzir', recurso: 'traducao' }, (entrada) =>
    servicos.integracoes.traduzir(entrada)
  );
  registrarAsync(
    CANAIS.LEMBRETE.PROCESSAR_AMANHA,
    { acao: 'processar', recurso: 'lembrete' },
    (entrada) => servicos.lembretes.processarAmanha(entrada)
  );
  registrar(CANAIS.LEMBRETE.LISTAR, { acao: 'listar', recurso: 'lembrete' }, (entrada) =>
    servicos.lembretes.listar(entrada)
  );

  // Qualquer canal futuro sem regra explícita é fail-closed (somente admin).
  for (const canal of TODOS_OS_CANAIS) {
    if (registrados.has(canal)) {
      continue;
    }
    registrarNaoImplementado(canal, { acao: 'obter', recurso: 'usuario' });
  }
}
