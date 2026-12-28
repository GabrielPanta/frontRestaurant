import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PedidoService } from '../../core/services/pedido.service';

@Component({
  standalone: true,
  imports: [CommonModule],
  templateUrl: './cocina.component.html',
  styleUrls: ['./cocina.component.css']
})
export class CocinaComponent implements OnInit, OnDestroy {

  tabActiva: 'EN_PREPARACION' | 'ENTREGADOS' | 'CANCELADOS' = 'EN_PREPARACION';

  pedidos: any[] = [];
  pedidosEntregados: any[] = [];
  pedidosCancelados: any[] = [];
  detalles: { [key: number]: any[] } = {};
  procesandoDetalles = new Set<number>();
  intervalo: any;
  ahora: number = Date.now();

  constructor(private pedidoService: PedidoService) {}

  ngOnInit(): void {
    this.cargarPedidos();

    // Refresco de datos cada 5 segundos
    this.intervalo = setInterval(() => {
      this.cargarPedidos();
      this.ahora = Date.now();
    }, 5000);
  }

  ngOnDestroy(): void {
    if (this.intervalo) {
      clearInterval(this.intervalo);
    }
  }

  cambiarTab(tab: 'EN_PREPARACION' | 'ENTREGADOS' | 'CANCELADOS') {
    this.tabActiva = tab;
    this.cargarPedidos();
  }

  cargarPedidos() {
    this.pedidoService.pedidosCocina().subscribe({
      next: data => {
        this.pedidos = data || [];
        this.pedidos.forEach(p => this.cargarDetalles(p.id));
      },
      error: err => console.error('Error cargando cocina', err)
    });

    this.pedidoService.pedidosCocinaEntregados().subscribe({
      next: data => {
        this.pedidosEntregados = data || [];
        if (this.tabActiva === 'ENTREGADOS') {
          this.pedidosEntregados.forEach(p => this.cargarDetalles(p.id));
        }
      },
      error: err => console.error('Error cargando entregados', err)
    });

    this.pedidoService.pedidosCocinaCancelados().subscribe({
      next: data => {
        this.pedidosCancelados = data || [];
        if (this.tabActiva === 'CANCELADOS') {
          this.pedidosCancelados.forEach(p => this.cargarDetalles(p.id));
        }
      },
      error: err => console.error('Error cargando cancelados', err)
    });
  }

  cargarDetalles(pedidoId: number) {
    this.pedidoService.obtenerDetalles(pedidoId)
      .subscribe(items => {
        this.detalles[pedidoId] = items || [];
      });
  }

  getMinutosTranscurridos(fechaStr: string): number {
    if (!fechaStr) return 0;
    const fechaPedido = new Date(fechaStr).getTime();
    const diff = this.ahora - fechaPedido;
    return Math.max(0, Math.floor(diff / 60000));
  }

  getEstadoClase(fechaStr: string): string {
    const mins = this.getMinutosTranscurridos(fechaStr);
    if (mins < 10) return 'color-low';
    if (mins < 20) return 'color-medium';
    return 'color-high';
  }

  marcarListo(pedidoId: number) {
    this.pedidoService.cambiarEstado(pedidoId, 'LISTO')
      .subscribe(() => this.cargarPedidos());
  }

  marcarItemListo(pedidoId: number, item: any) {
    if (!item?.id || this.procesandoDetalles.has(item.id)) return;

    this.procesandoDetalles.add(item.id);
    this.pedidoService.cambiarEstadoDetalle(item.id, 'LISTO').subscribe({
      next: () => {
        item.estado = 'LISTO';
        this.procesandoDetalles.delete(item.id);
        if (this.itemsParaCocina(pedidoId).length === 0) {
          this.pedidos = this.pedidos.filter(p => p.id !== pedidoId);
        }
        this.cargarPedidos();
      },
      error: err => {
        this.procesandoDetalles.delete(item.id);
        console.error('Error marcando plato listo', err);
      }
    });
  }

  itemsParaCocina(pedidoId: number): any[] {
    return (this.detalles[pedidoId] || []).filter(
      item => item.estado === 'EN_PREPARACION'
    );
  }

  itemsEntregados(pedidoId: number): any[] {
    return (this.detalles[pedidoId] || []).filter(
      item => item.estado === 'LISTO' || item.estado === 'ENTREGADO' || item.estado === 'CERRADO'
    );
  }

  itemsCancelados(pedidoId: number): any[] {
    return (this.detalles[pedidoId] || []).filter(
      item => item.estado === 'CANCELADO'
    );
  }

  cantidadListos(pedidoId: number): number {
    return this.itemsEntregados(pedidoId).length;
  }

  esAdicional(pedidoId: number): boolean {
    return this.cantidadListos(pedidoId) > 0;
  }
}


