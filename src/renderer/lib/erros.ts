/** Tradução de `ErroApp` para mensagens seguras em pt-BR. Nunca devolve stack nem detalhe cru. */

import type { ErroApp } from '../../shared/tipos';

const MENSAGENS: Record<ErroApp['codigo'], string> = {
  VALIDATION_ERROR: 'Revise os campos destacados.',
  NAO_AUTENTICADO: 'E-mail ou senha incorretos.',
  NAO_AUTORIZADO: 'Você não tem permissão para esta ação.',
  NAO_ENCONTRADO: 'O registro solicitado não foi encontrado.',
  CONFLITO: 'Não foi possível concluir: existem registros relacionados ou duplicados.',
  API_EXTERNA: 'O serviço externo está indisponível no momento. Tente novamente em instantes.',
  TIMEOUT: 'A consulta demorou mais que o esperado. Tente novamente.',
  LIMITE_API: 'O limite de consultas foi atingido. Aguarde um pouco e tente novamente.',
  CONFIGURACAO: 'Há uma configuração pendente. Procure o administrador do sistema.',
  INTERNO: 'Ocorreu um erro inesperado. Tente novamente; se persistir, procure o administrador.'
};

/** Mensagem única para toast/banner. O `erro.mensagem` do backend não é exibido diretamente. */
export function mensagemAmigavel(erro: ErroApp): string {
  if (erro.codigo === 'NAO_ENCONTRADO' && erro.mensagem.includes('aluno')) {
    return 'Aluno não encontrado. Verifique a lista e tente novamente.';
  }
  return MENSAGENS[erro.codigo];
}

const TRADUCOES_ZOD: ReadonlyArray<readonly [RegExp, string]> = [
  [/invalid_email|invalid email/i, 'Informe um e-mail válido.'],
  [/required/i, 'Este campo é obrigatório.'],
  [/too_small|at least|mínimo/i, 'Valor muito curto ou menor que o permitido.'],
  [/too_big|at most|máximo/i, 'Valor muito longo ou maior que o permitido.'],
  [/invalid/i, 'Valor inválido.']
];

function mensagemDoCampo(valor: unknown): string {
  if (typeof valor !== 'string' || valor.trim() === '') {
    return 'Verifique este campo.';
  }
  const traducao = TRADUCOES_ZOD.find(([padrao]) => padrao.test(valor));
  return traducao?.[1] ?? 'Verifique este campo.';
}

/**
 * `ErroApp.detalhes` é um `Record<string, unknown>` com chaves dos caminhos zod.
 * Só strings não vazias viram mensagem de campo; qualquer outro formato cai no genérico.
 */
export function camposDoErro(erro: ErroApp): Record<string, string> {
  if (erro.codigo !== 'VALIDATION_ERROR' || !erro.detalhes) {
    return {};
  }
  const campos: Record<string, string> = {};
  for (const [campo, valor] of Object.entries(erro.detalhes)) {
    campos[campo] = mensagemDoCampo(valor);
  }
  return campos;
}
