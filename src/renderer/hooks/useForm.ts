import { useCallback, useState } from 'react';
import type { ErroApp, Resposta } from '../../shared/tipos';
import { camposDoErro, mensagemAmigavel } from '../lib/erros';

export interface UseFormRetorno<T extends object> {
  valores: T;
  alterar: <K extends keyof T>(campo: K, valor: T[K]) => void;
  definirValores: (valores: T) => void;
  erros: Partial<Record<keyof T, string>>;
  erroGeral?: string;
  aplicarErroBackend: (erro: ErroApp) => void;
  validar: () => boolean;
  enviar: () => Promise<boolean>;
  enviando: boolean;
  sujo: boolean;
}

interface OpcoesForm<T extends object> {
  /** Validação leve de cliente: nunca substitui a validação zod do main. */
  validarCliente?: (valores: T) => Partial<Record<keyof T, string>>;
  mensagemSucesso?: string;
}

/**
 * Formulário controlado com feedback imediato. Toda decisão final vem do backend:
 * `VALIDATION_ERROR.detalhes` é aplicado campo a campo e os demais códigos viram texto seguro.
 */
export function useForm<T extends object>(
  valoresIniciais: T,
  enviar: (valores: T) => Promise<Resposta<unknown>>,
  opcoes: OpcoesForm<T> = {}
): UseFormRetorno<T> {
  const [valores, setValores] = useState<T>(valoresIniciais);
  const [erros, setErros] = useState<Partial<Record<keyof T, string>>>({});
  const [erroGeral, setErroGeral] = useState<string | undefined>(undefined);
  const [enviando, setEnviando] = useState(false);
  const [sujo, setSujo] = useState(false);

  const alterar = useCallback(<K extends keyof T>(campo: K, valor: T[K]) => {
    setValores((anteriores) => ({ ...anteriores, [campo]: valor }));
    setErros((anteriores) => ({ ...anteriores, [campo]: undefined }));
    setSujo(true);
  }, []);

  const definirValores = useCallback((novos: T) => {
    setValores(novos);
    setErros({});
    setErroGeral(undefined);
    setSujo(false);
  }, []);

  const aplicarErroBackend = useCallback((erro: ErroApp) => {
    const campos = camposDoErro(erro);
    const errosPorCampo: Partial<Record<keyof T, string>> = {};
    for (const [campo, mensagem] of Object.entries(campos)) {
      const chave = campo as keyof T & string;
      errosPorCampo[chave] = mensagem;
    }
    setErros(errosPorCampo);
    setErroGeral(Object.keys(campos).length > 0 ? undefined : mensagemAmigavel(erro));
  }, []);

  const validar = useCallback(() => {
    const encontrados = opcoes.validarCliente?.(valores) ?? {};
    setErros(encontrados);
    if (Object.keys(encontrados).length > 0) {
      setErroGeral('Revise os campos destacados.');
      return false;
    }
    setErroGeral(undefined);
    return true;
  }, [opcoes, valores]);

  const enviarFormulario = useCallback(async () => {
    if (!validar()) {
      return false;
    }
    setEnviando(true);
    setErroGeral(undefined);
    try {
      const resposta = await enviar(valores);
      if (resposta.ok) {
        setSujo(false);
        return true;
      }
      aplicarErroBackend(resposta.erro);
      return false;
    } catch {
      setErroGeral(mensagemAmigavel({ codigo: 'INTERNO', mensagem: '' }));
      return false;
    } finally {
      setEnviando(false);
    }
  }, [aplicarErroBackend, enviar, validar, valores]);

  return {
    valores,
    alterar,
    definirValores,
    erros,
    erroGeral,
    aplicarErroBackend,
    validar,
    enviar: enviarFormulario,
    enviando,
    sujo
  };
}
