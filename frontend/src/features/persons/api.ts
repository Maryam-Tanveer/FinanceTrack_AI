import { useQuery } from '@tanstack/react-query';
import { personsQueryOptions } from './queries';

export const usePersons = () => useQuery(personsQueryOptions);
