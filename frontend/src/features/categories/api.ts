import { useQuery } from '@tanstack/react-query';
import { categoriesQueryOptions } from './queries';

export const useCategories = () => useQuery(categoriesQueryOptions);
