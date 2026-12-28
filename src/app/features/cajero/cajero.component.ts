import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PedidoService } from '../../core/services/pedido.service';

@Component({
  selector: 'app-cajero',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './cajero.component.html',
  styleUrls: ['./cajero.component.css']
})
export class CajeroComponent implements OnInit, OnDestroy {

  pedidos: any[] = [];
  detalles: { [key: number]: any[] } = {};
  pedidoSeleccionado: any = null;
  loading = false;
  private intervalo: any;

  constructor(private pedidoService: PedidoService) {}

  ngOnInit(): void {
    this.cargarPedidos();
    // Actualización silenciosa cada 10 segundos
    this.intervalo = setInterval(() => this.cargarPedidos(true), 10000);
  }

  ngOnDestroy(): void {
    if (this.intervalo) {
      clearInterval(this.intervalo);
    }
  }

  cargarPedidos(silencioso = false) {
    if (!silencioso) this.loading = true;
    this.pedidoService.pedidosPorEstado('LISTO').subscribe({
      next: data => {
        this.pedidos = data;
        this.loading = false;

        if (this.pedidoSeleccionado) {
          const actualizado = data.find(p => p.id === this.pedidoSeleccionado.id);
          this.pedidoSeleccionado = actualizado || (data.length > 0 ? data[0] : null);
        } else if (data.length > 0) {
          this.seleccionarPedido(data[0]);
        }

        data.forEach(p => this.cargarDetalles(p.id));
      },
      error: () => this.loading = false
    });
  }

  seleccionarPedido(pedido: any) {
    this.pedidoSeleccionado = pedido;
    if (!this.detalles[pedido.id]) {
      this.cargarDetalles(pedido.id);
    }
  }

  cargarDetalles(pedidoId: number) {
    this.pedidoService.obtenerDetalles(pedidoId).subscribe({
      next: items => {
        this.detalles[pedidoId] = (items || []).filter((i: any) => i.estado !== 'CANCELADO');
      },
      error: err => console.error('Error cargando detalles del pedido', err)
    });
  }

  cerrarPedido(pedidoId: number) {
    if (!confirm('¿Confirmar cobro y cierre de pedido?')) return;
    
    this.pedidoService.cerrarPedido(pedidoId).subscribe({
      next: () => {
        this.pedidoSeleccionado = null;
        this.cargarPedidos();
      },
      error: err => alert(err.error?.message || err.error?.error || 'Error al cerrar el pedido')
    });
  }

  imprimirTicket() {
    window.print();
  }
}