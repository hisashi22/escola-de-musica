/** Mapas puros de DTO → tom visual. Nenhuma regra de negócio é aplicada aqui. */

import type { BadgeTom } from '../components/Feedback';
import type {
  EstadoInstrumento,
  StatusAula,
  StatusLembrete,
  StatusMensalidade
} from '../../shared/tipos';

export function tomStatusAula(status: StatusAula): BadgeTom {
  switch (status) {
    case 'realizada':
      return 'sucesso';
    case 'cancelada':
      return 'perigo';
    case 'reposicao':
      return 'aviso';
    default:
      return 'info';
  }
}

export function tomStatusMensalidade(status: StatusMensalidade): BadgeTom {
  switch (status) {
    case 'paga':
      return 'sucesso';
    case 'atrasada':
      return 'perigo';
    case 'cancelada':
      return 'neutro';
    default:
      return 'aviso';
  }
}

export function tomEstadoInstrumento(estado: EstadoInstrumento): BadgeTom {
  switch (estado) {
    case 'otimo':
      return 'sucesso';
    case 'bom':
      return 'info';
    case 'regular':
      return 'aviso';
    default:
      return 'perigo';
  }
}

export function tomStatusLembrete(status: StatusLembrete): BadgeTom {
  switch (status) {
    case 'enviado':
      return 'sucesso';
    case 'falhou':
      return 'perigo';
    case 'dry_run':
      return 'aviso';
    default:
      return 'neutro';
  }
}
