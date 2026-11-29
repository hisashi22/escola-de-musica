import { useState } from 'react';
import type { Idioma, TraducaoDTO } from '../../shared/tipos';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  SectionTitle,
  Select,
  Skeleton,
  Textarea
} from '../components';
import { api } from '../lib/clienteApi';
import { mensagemAmigavel } from '../lib/erros';

const IDIOMAS: readonly { value: Idioma; label: string }[] = [
  { value: 'pt', label: 'Português' },
  { value: 'en', label: 'Inglês' },
  { value: 'es', label: 'Espanhol' }
];

const ROTULO_IDIOMA: Record<Idioma, string> = {
  pt: 'Português',
  en: 'Inglês',
  es: 'Espanhol'
};

const LIMITE_TEXTO = 450;

type Estado = 'idle' | 'carregando' | 'pronto' | 'erro';

interface Validacao {
  texto?: string;
  idiomaDestino?: string;
}

/** Validação local apenas para feedback imediato; o backend continua sendo a fonte da verdade. */
function validar(texto: string, origem: Idioma, destino: Idioma): Validacao {
  const erros: Validacao = {};
  if (texto.trim() === '') {
    erros.texto = 'Informe o texto que deseja traduzir.';
  } else if (texto.length > LIMITE_TEXTO) {
    erros.texto = `O texto deve ter no máximo ${LIMITE_TEXTO} caracteres.`;
  }
  if (origem === destino) {
    erros.idiomaDestino = 'Escolha um idioma diferente do de origem.';
  }
  return erros;
}

export function TraducaoPage(): React.JSX.Element {
  const [texto, setTexto] = useState('');
  const [origem, setOrigem] = useState<Idioma>('pt');
  const [destino, setDestino] = useState<Idioma>('en');
  const [estado, setEstado] = useState<Estado>('idle');
  const [resultado, setResultado] = useState<TraducaoDTO | undefined>(undefined);
  const [erroApi, setErroApi] = useState<string | undefined>(undefined);
  const [erros, setErros] = useState<Validacao>({});

  async function traduzir(): Promise<void> {
    const problemas = validar(texto, origem, destino);
    setErros(problemas);
    if (Object.keys(problemas).length > 0) {
      return;
    }

    setEstado('carregando');
    setErroApi(undefined);
    setResultado(undefined);
    const resposta = await api.traducao.traduzir({ texto: texto.trim(), idiomaOrigem: origem, idiomaDestino: destino });
    if (!resposta.ok) {
      setErroApi(mensagemAmigavel(resposta.erro));
      setEstado('erro');
      return;
    }
    setResultado(resposta.dados);
    setEstado('pronto');
  }

  return (
    <>
      <SectionTitle
        titulo="Tradução"
        subtitulo="Tradução pontual de textos curtos. O provedor e o aviso de qualidade vêm da resposta do serviço."
      />

      <Card titulo="Traduzir texto">
        <p>
          Não cole dados de alunos: o texto é enviado a um serviço externo. Sem histórico persistido nesta tela.
        </p>
        <Textarea
          id="traducao-texto"
          label="Texto"
          value={texto}
          onChange={(valor) => {
            setTexto(valor);
            if (erros.texto) {
              setErros((anteriores) => ({ ...anteriores, texto: undefined }));
            }
          }}
          erro={erros.texto}
          ajuda={`${texto.length}/${LIMITE_TEXTO} caracteres. Limite definido pela API.`}
          linhas={5}
          required
        />
        <div className="campoComAcao">
          <Select
            id="traducao-origem"
            label="Idioma de origem"
            value={origem}
            onChange={(valor) => {
              setOrigem(valor as Idioma);
              if (erros.idiomaDestino) {
                setErros((anteriores) => ({ ...anteriores, idiomaDestino: undefined }));
              }
            }}
            opcoes={IDIOMAS}
            required
          />
          <Select
            id="traducao-destino"
            label="Idioma de destino"
            value={destino}
            onChange={(valor) => {
              setDestino(valor as Idioma);
              if (erros.idiomaDestino) {
                setErros((anteriores) => ({ ...anteriores, idiomaDestino: undefined }));
              }
            }}
            opcoes={IDIOMAS}
            erro={erros.idiomaDestino}
            required
          />
        </div>
        <Button onClick={() => void traduzir()} loading={estado === 'carregando'}>
          Traduzir
        </Button>
      </Card>

      {estado === 'carregando' ? (
        <Card titulo="Resultado">
          <Skeleton linhas={4} />
        </Card>
      ) : null}

      {estado === 'erro' ? (
        <Card titulo="Resultado">
          <ErrorState
            mensagem={erroApi ?? 'Não foi possível traduzir o texto.'}
            onTentarNovamente={() => void traduzir()}
          />
        </Card>
      ) : null}

      {estado === 'pronto' && resultado ? (
        <Card titulo="Resultado">
          <p>
            <strong>
              {ROTULO_IDIOMA[resultado.idiomaOrigem]} → {ROTULO_IDIOMA[resultado.idiomaDestino]}:
            </strong>{' '}
            {resultado.textoTraduzido}
          </p>
          <p>
            <Badge texto={`Provedor: ${resultado.provedor}`} tom="info" />
            {resultado.confianca === undefined ? null : (
              <span> · Confiança: {(resultado.confianca * 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%</span>
            )}
          </p>
          <p>{resultado.aviso}</p>
        </Card>
      ) : null}
    </>
  );
}
