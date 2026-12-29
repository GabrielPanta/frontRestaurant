import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PedidoService } from '../../core/services/pedido.service';
import { MenuItemService } from '../../core/services/menu-item.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  standalone: true,
  selector: 'app-para-llevar',
  imports: [CommonModule, FormsModule],
  templateUrl: './para-llevar.component.html',
  styleUrls: ['./para-llevar.component.css']
})
export class ParaLlevarComponent implements OnInit, OnDestroy {

  pedidos: any[] = [];
  platos: any[] = [];
  itemsPedido: any[] = [];
  platosListosPorPedido: { [key: number]: any[] } = {};

  modalAbierto = false;
  pedidoActivo: any = null;
  clienteActual = '';
  nuevoCliente = '';
  errorCliente = '';

  esAdmin = false;
  emailUsuario = localStorage.getItem('email') || '';
  soloMisPedidos = false;
  editandoNotaDetalleId: number | null = null;
  filtroPlato = '';

  private intervalo: any;

  constructor(
    private pedidoService: PedidoService,
    private menuService: MenuItemService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.esAdmin = this.authService.isAdmin();
    this.cargarPedidos();

    this.intervalo = setInterval(() => {
      this.cargarPedidos();
      if (this.pedidoActivo) {
        this.cargarItemsPedido(true);
      }
    }, 5000);
  }

  ngOnDestroy(): void {
    if (this.intervalo) {
      clearInterval(this.intervalo);
    }
  }

  get pedidosFiltrados(): any[] {
    if (!this.soloMisPedidos) return this.pedidos;
    return this.pedidos.filter(p => p.mozo?.email === this.emailUsuario);
  }

  get cantidadMisPedidos(): number {
    return this.pedidos.filter(p => p.mozo?.email === this.emailUsuario).length;
  }

  get platosFiltrados(): any[] {
    if (!this.filtroPlato) return this.platos;
    const filter = this.filtroPlato.toLowerCase();
    return this.platos.filter(plato => plato.nombre.toLowerCase().includes(filter));
  }

  get itemsPendientes() {
    return this.itemsPedido.filter(item => !item.estado || item.estado === 'PENDIENTE');
  }

  get itemsEnCocina() {
    return this.itemsPedido.filter(item => item.estado === 'EN_PREPARACION');
  }

  get itemsListosPorEntregar() {
    return this.itemsPedido.filter(item => item.estado === 'LISTO');
  }

  get itemsEntregados() {
    return this.itemsPedido.filter(item => item.estado === 'ENTREGADO');
  }

  get cantidadPendientes(): number {
    return this.itemsPendientes.reduce((acc, item) => acc + item.cantidad, 0);
  }

  get puedeCancelarPedido(): boolean {
    if (!this.pedidoActivo) return false;
    const soloPendientes =
      this.itemsEnCocina.length === 0 &&
      this.itemsListosPorEntregar.length === 0 &&
      this.itemsEntregados.length === 0;
    return this.esAdmin || soloPendientes;
  }

  trackByDetalleId(_index: number, item: any): number {
    return item.id;
  }

  primerNombreMozo(pedido: any): string {
    const nombre: string = pedido?.mozo?.nombre || '';
    return nombre ? nombre.trim().split(/\s+/)[0] : '';
  }

  cantidadPlatosListosPedido(pedidoId: number): number {
    return (this.platosListosPorPedido[pedidoId] || []).reduce(
      (acc, item) => acc + (item.cantidad || 1),
      0
    );
  }

  cargarPedidos() {
    this.pedidoService.pedidosParaLlevarActivos().subscribe({
      next: data => {
        this.pedidos = data || [];
        if (this.pedidoActivo) {
          const actualizado = this.pedidos.find(p => p.id === this.pedidoActivo.id);
          if (actualizado) {
            this.pedidoActivo = actualizado;
          }
        }
      },
      error: err => console.error('Error cargando pedidos para llevar', err)
    });

    this.pedidoService.detallesListos().subscribe({
      next: detalles => {
        const porPedido: { [key: number]: any[] } = {};
        for (const d of detalles || []) {
          const pId = d.pedido?.id;
          if (pId) {
            if (!porPedido[pId]) porPedido[pId] = [];
            porPedido[pId].push(d);
          }
        }
        this.platosListosPorPedido = porPedido;
      },
      error: err => console.error('Error cargando platos listos', err)
    });
  }

  iniciarNuevoPedido() {
    const nombre = this.nuevoCliente.trim();
    if (!nombre) {
      this.errorCliente = 'Primero ingresa el nombre del cliente para crear el pedido.';
      return;
    }

    this.errorCliente = '';
    this.clienteActual = nombre;
    this.nuevoCliente = '';
    this.pedidoActivo = null;
    this.itemsPedido = [];
    this.modalAbierto = true;
    this.cargarPlatos();
  }

  abrirPedido(pedido: any) {
    this.pedidoActivo = pedido;
    this.clienteActual = pedido.nombreCliente || 'Cliente';
    this.itemsPedido = [];
    this.modalAbierto = true;
    this.cargarItemsPedido();
    this.cargarPlatos();
  }

  cargarPlatos() {
    this.menuService.listarDisponibles().subscribe({
      next: data => {
        this.platos = data || [];
      },
      error: err => console.error('Error cargando platos', err)
    });
  }

  cargarItemsPedido(silencioso = false) {
    if (!this.pedidoActivo) return;

    this.pedidoService.listarItems(this.pedidoActivo.id).subscribe({
      next: items => {
        const activos = (items || []).filter((item: any) => item.estado !== 'CANCELADO');

        if (silencioso && this.editandoNotaDetalleId !== null) {
          const notaEnEdicion = this.itemsPedido.find(i => i.id === this.editandoNotaDetalleId)?.notas;
          const objetivo = activos.find((i: any) => i.id === this.editandoNotaDetalleId);
          if (objetivo && notaEnEdicion !== undefined) {
            objetivo.notas = notaEnEdicion;
          }
        }

        this.itemsPedido = activos;
        if (this.pedidoActivo) {
          this.pedidoActivo.total = activos.reduce(
            (acc: number, item: any) => acc + item.precio * item.cantidad,
            0
          );
        }
      },
      error: err => console.error('Error cargando items', err)
    });
  }

  agregarPlato(plato: any) {
    if (!this.pedidoActivo) {
      const request = {
        tipoPedido: 'PARA_LLEVAR',
        nombreCliente: this.clienteActual,
        items: [
          {
            menuItemId: plato.id,
            cantidad: 1
          }
        ]
      };

      this.pedidoService.crearPedidoConItems(request).subscribe({
        next: (pedido: any) => {
          this.pedidoActivo = pedido;
          this.cargarItemsPedido();
          this.cargarPedidos();
        },
        error: err => {
          alert(err.error?.message || err.error?.error || 'Error al crear pedido para llevar');
        }
      });
      return;
    }

    this.pedidoService.agregarItem(this.pedidoActivo.id, plato.id, 1).subscribe({
      next: () => {
        this.cargarItemsPedido();
        this.cargarPedidos();
      },
      error: err => {
        alert(err.error?.message || err.error?.error || 'No se pudo agregar el plato');
      }
    });
  }

  quitarPlato(plato: any) {
    if (!this.pedidoActivo) return;

    this.pedidoService.agregarItem(this.pedidoActivo.id, plato.id, -1).subscribe({
      next: (pedido: any) => {
        if (!pedido) {
          this.pedidoActivo = null;
          this.itemsPedido = [];
          this.cargarPedidos();
          return;
        }
        this.cargarItemsPedido();
        this.cargarPedidos();
      },
      error: err => {
        alert(err.error?.message || err.error?.error || 'No se pudo quitar el plato');
      }
    });
  }

  actualizarNota(item: any, nota: string) {
    item.notas = nota;
    if (item.id) {
      this.pedidoService.actualizarNotas(item.id, nota).subscribe({
        error: err => console.error('Error guardando nota', err)
      });
    }
  }

  enviarACocina() {
    if (!this.pedidoActivo || this.itemsPendientes.length === 0) return;

    this.pedidoService.cambiarEstado(this.pedidoActivo.id, 'EN_PREPARACION').subscribe({
      next: () => {
        this.cerrarModal();
        this.cargarPedidos();
      },
      error: err => {
        alert(err.error?.message || err.error?.error || 'Error al enviar a cocina');
      }
    });
  }

  marcarPlatoEntregado(item: any) {
    if (!item?.id) return;

    this.pedidoService.cambiarEstadoDetalle(item.id, 'ENTREGADO').subscribe({
      next: () => {
        item.estado = 'ENTREGADO';
        this.cargarItemsPedido();
        this.cargarPedidos();
      },
      error: err => {
        alert(err.error?.message || err.error?.error || 'No se pudo marcar el plato como entregado');
      }
    });
  }

  cancelarPlatoEnviado(item: any, cantidad: number = 1) {
    if (!item?.id) return;

    const nombre = item.menuItem?.nombre || 'este plato';
    const esListo = item.estado === 'LISTO' || item.estado === 'ENTREGADO';
    const eliminarTodo = cantidad <= 0 || cantidad >= item.cantidad;

    const mensaje = esListo
      ? (eliminarTodo
          ? `⚠️ "${nombre}" (x${item.cantidad}) ya está LISTO. ¿Seguro que deseas anularlo de la cuenta?`
          : `⚠️ "${nombre}" ya está LISTO. ¿Seguro que deseas descontar 1 unidad de la cuenta?`)
      : (eliminarTodo
          ? `¿Cancelar "${nombre}" (x${item.cantidad}) que está en cocina?\nRecuerda avisar a cocina.`
          : `¿Restar 1 unidad de "${nombre}" en cocina?\nRecuerda avisar a cocina.`);

    if (!confirm(mensaje)) return;

    this.pedidoService.cancelarDetalle(item.id, cantidad).subscribe({
      next: (pedidoActualizado: any) => {
        if (!pedidoActualizado) {
          this.cerrarModal();
          this.cargarPedidos();
          return;
        }
        this.pedidoActivo = pedidoActualizado;
        this.cargarItemsPedido();
        this.cargarPedidos();
      },
      error: err => {
        alert(err.error?.message || err.error?.error || 'No se pudo cancelar el plato');
      }
    });
  }

  cancelarPedido() {
    if (!this.pedidoActivo || !this.puedeCancelarPedido) return;

    const yaEnCocinaOListo =
      this.itemsEnCocina.length > 0 ||
      this.itemsListosPorEntregar.length > 0 ||
      this.itemsEntregados.length > 0;

    const mensaje = yaEnCocinaOListo
      ? '⚠️ Este pedido ya tiene platos enviados a cocina o listos. ¿Seguro que deseas ANULARLO?'
      : '¿Seguro que deseas cancelar este pedido para llevar?';

    if (!confirm(mensaje)) return;

    this.pedidoService.cancelarPedido(this.pedidoActivo.id).subscribe({
      next: () => {
        this.cerrarModal();
        this.cargarPedidos();
      },
      error: err => {
        alert(err.error?.message || err.error?.error || 'No se pudo cancelar el pedido');
      }
    });
  }

  cerrarModal() {
    this.modalAbierto = false;
    this.pedidoActivo = null;
    this.clienteActual = '';
    this.itemsPedido = [];
    this.editandoNotaDetalleId = null;
    this.filtroPlato = '';
  }

  imprimirTicket() {
    window.print();
  }
}
