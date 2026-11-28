import { compareSync } from 'bcryptjs';
import { loginSchema } from '../../shared/schemas';
import type { UsuarioDTO } from '../../shared/tipos';
import { ErroDeDominio } from '../erros';
import type { ContextoServicos } from './contexto';

const CREDENCIAIS_INVALIDAS = 'E-mail ou senha inválidos.';

/** Verifica credenciais sem revelar se o e-mail existe nem se a conta está ativa. */
export class ServicoAutenticacao {
  constructor(private readonly ctx: ContextoServicos) {}

  login(entrada: unknown): UsuarioDTO {
    const { email, senha } = loginSchema.parse(entrada);
    const credencial = this.ctx.repositorios.usuarios.obterPorEmailComHash(email);

    if (!credencial || !compareSync(senha, credencial.senhaHash)) {
      throw new ErroDeDominio('NAO_AUTENTICADO', CREDENCIAIS_INVALIDAS);
    }

    const usuario = this.ctx.repositorios.usuarios.obter(credencial.id);
    if (!usuario || !usuario.ativo) {
      throw new ErroDeDominio('NAO_AUTENTICADO', CREDENCIAIS_INVALIDAS);
    }

    return usuario;
  }
}
