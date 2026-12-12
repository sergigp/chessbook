import { Breadcrumb } from '../components/breadcrumb';
import { routes } from '../routes';

/** `/train`: progress of the analysis and training sessions on positions of my games. */
export function TrainScreen() {
  return <Breadcrumb items={[{ label: 'Home', to: routes.home() }, { label: 'Train' }]} />;
}
