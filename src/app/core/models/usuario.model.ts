export interface Usuario {
  id?: number;
  nombre: string;
  email: string;
  password?: string;
  rol: 'ADMIN' | 'MOZO' | 'COCINA' | 'CAJERO';
  activo?: boolean;
}
