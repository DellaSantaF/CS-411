import { parameters } from '../physics/formula.ts';
import type { ParameterId } from '../shared/contracts.ts';

export function ParameterSymbol({ id }: { id: ParameterId }) {
  return <span className="parameter-notation">{id === 'cl' ? <>C<sub>L</sub></> : parameters[id].symbol}</span>;
}
