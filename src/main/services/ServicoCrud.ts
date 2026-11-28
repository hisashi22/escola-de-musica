import { idSchema } from '../../shared/schemas';
import { erroNaoEncontrado, erroValidacao } from '../erros';
import type { DadosGravacao, RepositorioBase } from '../repositorios/RepositorioBase';

/**
 * Serviço base de CRUD. Toda entrada chega como `unknown` (IPC não é confiável)
 * e só vira dado de domínio depois da validação zod da subclasse.
 */
export abstract class ServicoCrud<
  TDto extends { id: number },
  TCriar extends object,
  TAtualizar extends object
> {
  protected abstract readonly repositorio: RepositorioBase<TDto>;
  protected abstract readonly mapa: Readonly<Record<string, string>>;
  protected abstract readonly entidade: string;
  protected readonly camposIgnorados: readonly string[] = [];
  protected readonly campoAtivo?: string;
  protected readonly colunaAtiva?: string;

  protected abstract validarCriar(entrada: unknown): TCriar;
  protected abstract validarAtualizar(entrada: unknown): { id: number; dados: TAtualizar };

  protected dadosAdicionaisCriar(_dados: TCriar): DadosGravacao {
    return {};
  }

  protected dadosAdicionaisAtualizar(_id: number, _dados: TAtualizar): DadosGravacao {
    return {};
  }

  listar(filtro: unknown = {}): TDto[] {
    if (typeof filtro !== 'object' || filtro === null || Array.isArray(filtro)) {
      throw erroValidacao('Filtro deve ser um objeto.');
    }

    const filtroObjeto = filtro as Record<string, unknown>;
    const campoAtivo = this.campoAtivo;
    let itens = this.repositorio.listar();

    // Exclusão lógica: inativos só aparecem quando explicitamente pedidos.
    if (campoAtivo && filtroObjeto['ativo'] !== false) {
      itens = itens.filter(
        (item) => (item as unknown as Record<string, unknown>)[campoAtivo] !== false
      );
    }

    for (const [chave, valor] of Object.entries(filtroObjeto)) {
      if (valor === undefined || chave === 'ativo') {
        continue;
      }
      itens = itens.filter((item) => (item as unknown as Record<string, unknown>)[chave] === valor);
    }

    return itens;
  }

  obter(id: unknown): TDto {
    const idValidado = this.validarId(id);
    const encontrado = this.repositorio.obter(idValidado);
    if (!encontrado) {
      throw erroNaoEncontrado(this.entidade);
    }
    return encontrado;
  }

  criar(entrada: unknown): TDto {
    const dados = this.validarCriar(entrada);
    const registro = { ...this.paraBanco(dados), ...this.dadosAdicionaisCriar(dados) };
    const id = this.repositorio.criar(registro);
    return this.obter(id);
  }

  atualizar(entrada: unknown): TDto {
    const { id, dados } = this.validarAtualizar(entrada);
    const registro = { ...this.paraBanco(dados), ...this.dadosAdicionaisAtualizar(id, dados) };

    if (Object.keys(registro).length === 0) {
      throw erroValidacao('Nenhum campo informado para atualização.');
    }

    if (!this.repositorio.atualizar(id, registro)) {
      throw erroNaoEncontrado(this.entidade);
    }
    return this.obter(id);
  }

  excluir(id: unknown): { id: number } {
    const idValidado = this.validarId(id);

    if (this.colunaAtiva) {
      if (!this.repositorio.atualizar(idValidado, { [this.colunaAtiva]: 0 })) {
        throw erroNaoEncontrado(this.entidade);
      }
      return { id: idValidado };
    }

    if (!this.repositorio.excluir(idValidado)) {
      throw erroNaoEncontrado(this.entidade);
    }
    return { id: idValidado };
  }

  protected paraBanco(dados: object): DadosGravacao {
    const registro = dados as Record<string, unknown>;
    const resultado: DadosGravacao = {};

    for (const [chave, valor] of Object.entries(registro)) {
      if (valor === undefined || this.camposIgnorados.includes(chave)) {
        continue;
      }
      const coluna = this.mapa[chave];
      if (!coluna) {
        throw erroValidacao(`Campo não aceito: ${chave}`);
      }
      resultado[coluna] = valor;
    }

    return resultado;
  }

  protected validarId(id: unknown): number {
    return idSchema.parse(id);
  }
}
