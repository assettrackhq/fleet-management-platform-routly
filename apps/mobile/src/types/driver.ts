export type { Driver } from './api';

export interface DriversQuery {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
}
