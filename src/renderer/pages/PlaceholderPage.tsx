import { Card, EmptyState, SectionTitle } from '../components';

export interface PlaceholderPageProps {
  titulo: string;
}

/** Tela temporária enquanto o módulo correspondente não é implementado. */
export function PlaceholderPage({ titulo }: PlaceholderPageProps): React.JSX.Element {
  return (
    <>
      <SectionTitle titulo={titulo} subtitulo="Esta área será implementada no próximo marco." />
      <Card>
        <EmptyState
          titulo="Em preparação"
          descricao="Os dados continuam disponíveis pelas telas já concluídas. Nenhuma ação é executada aqui."
        />
      </Card>
    </>
  );
}
