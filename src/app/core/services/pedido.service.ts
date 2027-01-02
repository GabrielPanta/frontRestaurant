import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Pedido } from '../models/pedido.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class PedidoService {

  private apiUrl = `${environment.apiUrl}/pedidos`;

  constructor(private http: HttpClient) {}

  obtenerPedidoActivoPorMesa(mesaId: number): Observable<Pedido | null> {
    return this.http.get<Pedido | null>(`${this.apiUrl}/mesa/${mesaId}/activo`);
  }

  crearPedido(mesaId: number) {
    return this.http.post<any>(this.apiUrl, {
      mesaId,
      items: []
    });
  }

  agregarItem(pedidoId: number, menuItemId: number, cantidad: number, notas?: string) {
    const params: any = { menuItemId, cantidad };
    if (notas !== undefined && notas !== null) {
      params.notas = notas;
    }
    return this.http.post<any>(
      `${this.apiUrl}/${pedidoId}/items`,
      null,
      { params }
    );
  }

  actualizarNotas(detalleId: number, notas: string) {
    return this.http.put<any>(
      `${this.apiUrl}/detalles/${detalleId}/notas`,
      notas
    );
  }

  cambiarEstadoDetalle(detalleId: number, estado: string) {
    return this.http.put<any>(
      `${this.apiUrl}/detalles/${detalleId}/estado`,
      null,
      { params: { estado } }
    );
  }

  detallesListos() {
    return this.http.get<any[]>(`${this.apiUrl}/detalles/listos`);
  }

  cancelarDetalle(detalleId: number, cantidad: number = 1) {
    return this.http.delete<any>(`${this.apiUrl}/detalles/${detalleId}`, {
      params: { cantidad }
    });
  }

  listarItems(pedidoId: number) {
    return this.http.get<any[]>(`${this.apiUrl}/${pedidoId}/items`);
  }

  pedidosCocina() {
    return this.http.get<any[]>(`${this.apiUrl}/cocina`);
  }

  pedidosCocinaEntregados() {
    return this.http.get<any[]>(`${this.apiUrl}/cocina/entregados`);
  }

  pedidosCocinaCancelados() {
    return this.http.get<any[]>(`${this.apiUrl}/cocina/cancelados`);
  }

  pedidosParaLlevarActivos() {
    return this.http.get<any[]>(`${this.apiUrl}/para-llevar/activos`);
  }

  cambiarEstado(pedidoId: number, estado: string) {
    return this.http.put<any>(
      `${this.apiUrl}/${pedidoId}/estado`,
      null,
      { params: { estado } }
    );
  }

  obtenerDetalles(pedidoId: number) {
    return this.http.get<any[]>(`${this.apiUrl}/${pedidoId}/detalles`);
  }

  cerrarPedido(id: number, metodoPago?: string) {
    const options = metodoPago ? { params: { metodoPago } } : {};
    return this.http.put(`${this.apiUrl}/${id}/cerrar`, {}, options);
  }

  boletasPorRango(inicio?: string, fin?: string) {
    const params: any = {};
    if (inicio) params.inicio = inicio;
    if (fin) params.fin = fin;
    return this.http.get<any[]>(`${this.apiUrl}/boletas`, { params });
  }

  cancelarPedido(id: number) {
    return this.http.put(`${this.apiUrl}/${id}/cancelar`, {});
  }

  crearPedidoConItems(request: any) {
    return this.http.post(this.apiUrl, request);
  }

  pedidosPorEstado(estado: string) {
    return this.http.get<any[]>(`${this.apiUrl}/estado/${estado}`);
  }

}



