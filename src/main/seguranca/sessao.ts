import type { UsuarioDTO } from '../../shared/tipos';
import { ErroDeDominio } from '../erros';
import type { Acao, Recurso } from './permissoes';
import { PermissoesService } from './permissoes';

interface Autenticador {
  login(entrada: unknown): UsuarioDTO;
}

interface ConsultaUsuario {
  obter(id: number): UsuarioDTO | undefined;
}

export interface OpcoesGerenciadorSessoes {
  readonly autenticacao: Autenticador;
  readonly usuarios: ConsultaUsuario;
  readonly agoraMs?: () => number;
  readonly permissoes?: PermissoesService;
  readonly maxTentativas?: number;
  readonly janelaMs?: number;
}

const JANELA_PADRAO_MS = 15 * 60 * 1000;

/**
 * Sessão vive apenas no main e é indexada por `webContents.id`.
 * O renderer não recebe token: a identidade vem do remetente do IPC.
 */
export class GerenciadorSessoes {
  private readonly sessoes = new Map<number, UsuarioDTO>();
  private readonly tentativas = new Map<number, number[]>();
  private readonly permissoes: PermissoesService;
  private readonly agoraMs: () => number;
  private readonly maxTentativas: number;
  private readonly janelaMs: number;

  constructor(private readonly opcoes: OpcoesGerenciadorSessoes) {
    this.permissoes = opcoes.permissoes ?? new PermissoesService();
    this.agoraMs = opcoes.agoraMs ?? Date.now;
    this.maxTentativas = opcoes.maxTentativas ?? 5;
    this.janelaMs = opcoes.janelaMs ?? JANELA_PADRAO_MS;
  }

  login(webContentsId: number, entrada: unknown): UsuarioDTO {
    const agora = this.agoraMs();
    const recentes = (this.tentativas.get(webContentsId) ?? []).filter(
      (instante) => agora - instante < this.janelaMs
    );

    if (recentes.length >= this.maxTentativas) {
      this.tentativas.set(webContentsId, recentes);
      throw new ErroDeDominio(
        'NAO_AUTORIZADO',
        'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.'
      );
    }

    try {
      const usuario = this.opcoes.autenticacao.login(entrada);
      this.tentativas.delete(webContentsId);
      this.sessoes.set(webContentsId, usuario);
      return usuario;
    } catch (erro: unknown) {
      // Só falhas de credencial contam: payload inválido não é força bruta.
      if (erro instanceof ErroDeDominio && erro.codigo === 'NAO_AUTENTICADO') {
        this.tentativas.set(webContentsId, [...recentes, agora]);
      }
      throw erro;
    }
  }

  logout(webContentsId: number): { sucesso: true } {
    this.sessoes.delete(webContentsId);
    this.tentativas.delete(webContentsId);
    return { sucesso: true };
  }

  sessao(webContentsId: number): UsuarioDTO | null {
    const usuario = this.sessoes.get(webContentsId);
    if (!usuario) {
      return null;
    }
    return this.usuarioAto(webContentsId, usuario);
  }

  /** Usado por todos os handlers não-públicos. Falha fechada. */
  exigir(webContentsId: number, acao: Acao, recurso: Recurso): UsuarioDTO {
    const usuario = this.sessoes.get(webContentsId);
    if (!usuario) {
      throw new ErroDeDominio('NAO_AUTENTICADO', 'Faça login para continuar.');
    }

    const atual = this.usuarioAto(webContentsId, usuario);
    if (!atual) {
      throw new ErroDeDominio('NAO_AUTENTICADO', 'Faça login para continuar.');
    }
    this.permissoes.exigir(atual, acao, recurso);
    return atual;
  }

  /** Revalida a conta a cada chamada: desativar um usuário derruba a sessão. */
  private usuarioAto(webContentsId: number, usuario: UsuarioDTO): UsuarioDTO | null {
    const atual = this.opcoes.usuarios.obter(usuario.id);
    if (!atual || !atual.ativo) {
      this.sessoes.delete(webContentsId);
      return null;
    }
    return atual;
  }
}
