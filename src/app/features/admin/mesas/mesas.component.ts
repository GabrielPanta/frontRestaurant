import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MesaService } from '../../../core/services/mesa.service';
import { Mesa } from '../../../core/models/mesa.model';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { PedidoService } from '../../../core/services/pedido.service';
import { Pedido } from '../../../core/models/pedido.model';
import { MenuItemService } from '../../../core/services/menu-item.service';



@Component({
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './mesas.component.html',
  styleUrls: ['./mesas.component.css']
})
export class MesasComponent implements OnInit, OnDestroy {

  mesas: Mesa[] = [];

  mesaSeleccionada: Mesa | null = null;

  pedidoActivo: any = null;

  platos: any[] = [];
  itemsPedido: any[] = [];

  pedidosPorMesa: { [key: number]: any } = {};
  platosListosParaServir: any[] = [];
  platosListosPorMesa: { [key: number]: any[] } = {};
  private intervalo: any;

  nuevaMesa: Partial<Mesa> = {
    numero: 0,
    estado: 'LIBRE'
  };

  esAdmin = false;
  emailUsuario = localStorage.getItem('email') || '';
  soloMisMesas = false;
  editandoNotaDetalleId: number | null = null;
  filtroPlato: string = '';

  get mesasFiltradas(): Mesa[] {
    if (!this.soloMisMesas) return this.mesas;
    return this.mesas.filter(
      mesa => this.pedidosPorMesa[mesa.id]?.mozo?.email === this.emailUsuario
    );
  }

  get cantidadMisMesas(): number {
    return this.mesas.filter(
      mesa => this.pedidosPorMesa[mesa.id]?.mozo?.email === this.emailUsuario
    ).length;
  }

  primerNombreMozo(mesaId: number): string {
    const nombre: string = this.pedidosPorMesa[mesaId]?.mozo?.nombre || '';
    if (!nombre) return '';
    return nombre.trim().split(/\s+/)[0];
  }

  trackByDetalleId(_index: number, item: any): number {
    return item.id;
  }

  get platosFiltrados() {
    if (!this.filtroPlato) return this.platos;
    const filter = this.filtroPlato.toLowerCase();
    return this.platos.filter(plato => 
      plato.nombre.toLowerCase().includes(filter)
    );
  }

  get itemsPendientes() {
    return this.itemsPedido.filter(item => !item.estado || item.estado === 'PENDIENTE');
  }

  get itemsEnCocina() {
    return this.itemsPedido.filter(item => item.estado === 'EN_PREPARACION');
  }

  get itemsListosPorServir() {
    return this.itemsPedido.filter(item => item.estado === 'LISTO');
  }

  get itemsServidos() {
    return this.itemsPedido.filter(item => item.estado === 'ENTREGADO');
  }

  get cantidadPendientes() {
    return this.itemsPendientes.reduce((acc, item) => acc + item.cantidad, 0);
  }

  get puedeCancelarPedido(): boolean {
    if (!this.pedidoActivo) return false;
    const soloPendientes =
      this.itemsEnCocina.length === 0 &&
      this.itemsListosPorServir.length === 0 &&
      this.itemsServidos.length === 0;
    return this.esAdmin || soloPendientes;
  }

  cantidadPlatosListosMesa(mesaId: number): number {
    return (this.platosListosPorMesa[mesaId] || []).reduce((acc, item) => acc + (item.cantidad || 1), 0);
  }

  tienePedidoActivo(mesa: Mesa): boolean {
    return !!this.pedidosPorMesa[mesa.id];
  }

  motivoBloqueoMesa(mesa: Mesa, accion: string): string {
    const pedido = this.pedidosPorMesa[mesa.id];
    if (!pedido) return accion;
    if (pedido.estado === 'EN_PREPARACION') {
      return 'No disponible: la mesa tiene un pedido en cocina';
    }
    if (pedido.estado === 'LISTO') {
      return 'No disponible: pedido listo pendiente de cobro en Caja';
    }
    return 'No disponible: la mesa tiene un pedido activo (cancélalo desde la mesa)';
  }

  constructor(
    private mesaService: MesaService,
    private pedidoService: PedidoService,
    private menuService: MenuItemService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.cargarMesas();
    this.esAdmin = this.authService.isAdmin();

    // Refresco automático cada 5 segundos para avisar al mozo apenas un plato esté listo
    this.intervalo = setInterval(() => {
      this.cargarEstadosPedidosMesas();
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

  cargarMesas() {
    this.mesaService.listar().subscribe(data => {
      this.mesas = data;
      this.cargarEstadosPedidosMesas();
    });
  }

  cargarEstadosPedidosMesas() {
    const nuevoMapa: { [key: number]: any } = {};
    const estados = ['PENDIENTE', 'EN_PREPARACION', 'LISTO'];
    let completados = 0;

    estados.forEach(estado => {
      this.pedidoService.pedidosPorEstado(estado).subscribe({
        next: pedidos => {
          pedidos.forEach(p => {
            if (p.mesa) {
              nuevoMapa[p.mesa.id] = p;
            }
          });
          completados++;
          if (completados === estados.length) {
            this.pedidosPorMesa = nuevoMapa;
          }
        },
        error: err => {
          console.error(`Error cargando pedidos ${estado}`, err);
          completados++;
        }
      });
    });

    this.pedidoService.detallesListos().subscribe({
      next: detalles => {
        this.platosListosParaServir = detalles || [];
        const porMesa: { [key: number]: any[] } = {};
        for (const d of this.platosListosParaServir) {
          const mesaId = d.pedido?.mesa?.id;
          if (mesaId) {
            if (!porMesa[mesaId]) porMesa[mesaId] = [];
            porMesa[mesaId].push(d);
          }
        }
        this.platosListosPorMesa = porMesa;
      },
      error: err => console.error('Error cargando platos listos', err)
    });
  }

  abrirMesaPorId(mesaId: number) {
    const mesa = this.mesas.find(m => m.id === mesaId);
    if (mesa) {
      this.abrirPedido(mesa);
    }
  }

  marcarPlatoServido(item: any, event?: Event) {
    if (event) event.stopPropagation();
    if (!item?.id) return;

    this.pedidoService.cambiarEstadoDetalle(item.id, 'ENTREGADO').subscribe({
      next: () => {
        item.estado = 'ENTREGADO';
        this.cargarEstadosPedidosMesas();
        if (this.pedidoActivo) {
          this.cargarItemsPedido();
        }
      },
      error: err => {
        alert(err.error?.message || err.error?.error || 'No se pudo marcar el plato como servido');
      }
    });
  }

  crearMesa() {
    if (!this.nuevaMesa.numero) return;

    const existe = this.mesas.some(m => m.numero === this.nuevaMesa.numero);
    if (existe) {
      alert('Ya existe una mesa con ese número');
      return;
    }

    this.mesaService.crear(this.nuevaMesa).subscribe({
      next: () => {
        this.nuevaMesa.numero = 0;
        this.cargarMesas();
      },
      error: err => {
        alert(err.error?.message || 'Error al crear mesa');
      }
    });
  }

  cambiarEstado(mesa: Mesa, estado: string) {
    if (this.tienePedidoActivo(mesa)) {
      alert(this.motivoBloqueoMesa(mesa, ''));
      return;
    }

    this.mesaService.cambiarEstado(mesa.id, estado).subscribe({
      next: () => this.cargarMesas(),
      error: err => {
        alert(err.error?.message || err.error?.error || 'No se pudo cambiar el estado de la mesa');
      }
    });
  }

  eliminarMesa(mesaId: number) {
    if (!confirm('¿Seguro que deseas eliminar esta mesa?')) return;

    this.mesaService.eliminar(mesaId).subscribe({
      next: () => this.cargarMesas(),
      error: err => alert(err.error?.message || err.error?.error || 'No se pudo eliminar la mesa')
    });
  }

  abrirPedido(mesa: Mesa) {
    this.mesaSeleccionada = mesa;
    this.itemsPedido = [];

    this.pedidoService.obtenerPedidoActivoPorMesa(mesa.id)
      .subscribe({
        next: pedido => {
          if (pedido) {
            this.pedidoActivo = pedido;
            this.cargarItemsPedido();
          } else {
            this.pedidoActivo = null;
          }
          this.cargarPlatos();
        },
        error: () => {
          this.pedidoActivo = null;
          this.cargarPlatos();
        }
      });
  }

  cargarPlatos() {
    this.menuService.listarDisponibles().subscribe({
      next: data => {
        this.platos = data;
      },
      error: err => {
        console.error('Error cargando platos', err);
      }
    });
  }

  agregarPlato(plato: any) {
    if (!this.mesaSeleccionada) return;

    if (!this.pedidoActivo) {
      const request = {
        mesaId: this.mesaSeleccionada.id,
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
          this.cargarMesas();
        },
        error: err => {
          alert(err.error?.message || 'Error al crear pedido');
        }
      });

      return;
    }

    this.pedidoService.agregarItem(
      this.pedidoActivo.id,
      plato.id,
      1
    ).subscribe(() => {
      this.cargarItemsPedido();
      this.cargarMesas();
    });
  }

  quitarPlato(plato: any) {
    if (!this.pedidoActivo) return;

    this.pedidoService.agregarItem(
      this.pedidoActivo.id,
      plato.id,
      -1
    ).subscribe({
      next: (pedido: any) => {
        if (!pedido) {
          this.pedidoActivo = null;
          this.itemsPedido = [];
          if (this.mesaSeleccionada) {
            this.mesaSeleccionada.estado = 'LIBRE';
          }
          this.cargarMesas();
          return;
        }
        this.cargarItemsPedido();
        this.cargarMesas();
      },
      error: err => {
        alert(err.error?.message || err.error?.error || 'No se pudo quitar el plato');
      }
    });
  }

  cargarItemsPedido(silencioso = false) {
    if (!this.pedidoActivo) return;

    this.pedidoService.listarItems(this.pedidoActivo.id).subscribe({
      next: items => {
        const activos = (items || []).filter((item: any) => item.estado !== 'CANCELADO');

        // Si el mozo está escribiendo una nota en este instante, no pisar su texto durante el auto-refresco
        if (silencioso && this.editandoNotaDetalleId !== null) {
          const notaEnEdicion = this.itemsPedido.find(i => i.id === this.editandoNotaDetalleId)?.notas;
          const objetivo = activos.find((i: any) => i.id === this.editandoNotaDetalleId);
          if (objetivo && notaEnEdicion !== undefined) {
            objetivo.notas = notaEnEdicion;
          }
        }

        this.itemsPedido = activos;
        // Recalcular total localmente para actualización instantánea
        if (this.pedidoActivo) {
          const total = activos.reduce((acc: number, item: any) => acc + (item.precio * item.cantidad), 0);
          this.pedidoActivo.total = total;
        }
      },
      error: err => {
        console.error('Error cargando items', err);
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
        this.cargarMesas();
      },
      error: err => {
        console.error('Error al enviar a cocina', err);
        alert(err.error?.error || err.error?.message || 'Error al enviar a cocina');
      }
    });
  }

  cerrarPedido() {
    if (!this.pedidoActivo || this.itemsPedido.length === 0) return;

    if (!confirm('¿Deseas cerrar y liberar la mesa?')) return;

    this.pedidoService.cerrarPedido(this.pedidoActivo.id).subscribe({
      next: () => {
        this.pedidoActivo = null;
        this.cerrarModal();
        this.cargarMesas();
      },
      error: err => {
        alert(err.error?.message || err.error?.error || 'No se pudo cerrar el pedido');
      }
    });
  }

  cancelarPedido() {
    if (!this.pedidoActivo || !this.puedeCancelarPedido) return;

    const yaEnCocinaOListo =
      this.itemsEnCocina.length > 0 ||
      this.itemsListosPorServir.length > 0 ||
      this.itemsServidos.length > 0;
    const mensaje = yaEnCocinaOListo
      ? '⚠️ Este pedido ya tiene platos enviados a cocina o listos. ¿Seguro que deseas ANULARLO y liberar la mesa?'
      : '¿Seguro que deseas cancelar este pedido y liberar la mesa?';

    if (!confirm(mensaje)) return;

    this.pedidoService.cancelarPedido(this.pedidoActivo.id).subscribe({
      next: () => {
        this.cerrarModal();
        this.cargarMesas();
      },
      error: err => {
        alert(err.error?.message || err.error?.error || 'No se pudo cancelar el pedido');
      }
    });
  }

  cancelarPlatoEnviado(item: any, cantidad: number = 1) {
    if (!item?.id) return;

    const nombre = item.menuItem?.nombre || 'este plato';
    const esListo = item.estado === 'LISTO' || item.estado === 'ENTREGADO';
    const eliminarTodo = cantidad <= 0 || cantidad >= item.cantidad;

    let mensaje = '';
    if (esListo) {
      mensaje = eliminarTodo
        ? `⚠️ "${nombre}" (x${item.cantidad}) ya está LISTO. ¿Seguro que deseas anularlo de la cuenta?`
        : `⚠️ "${nombre}" ya está LISTO. ¿Seguro que deseas descontar 1 unidad de la cuenta?`;
    } else {
      mensaje = eliminarTodo
        ? `¿Cancelar "${nombre}" (x${item.cantidad}) que está en cocina?\nRecuerda avisar a cocina.`
        : `¿Restar 1 unidad de "${nombre}" en cocina?\nRecuerda avisar a cocina.`;
    }

    if (!confirm(mensaje)) return;

    this.pedidoService.cancelarDetalle(item.id, cantidad).subscribe({
      next: (pedidoActualizado: any) => {
        if (!pedidoActualizado) {
          this.pedidoActivo = null;
          this.itemsPedido = [];
          if (this.mesaSeleccionada) {
            this.mesaSeleccionada.estado = 'LIBRE';
          }
          this.cargarMesas();
          return;
        }
        this.pedidoActivo = pedidoActualizado;
        this.cargarItemsPedido();
        this.cargarMesas();
      },
      error: err => {
        alert(err.error?.message || err.error?.error || 'No se pudo cancelar el plato');
      }
    });
  }


  cerrarModal() {
    this.mesaSeleccionada = null;
    this.pedidoActivo = null;
    this.itemsPedido = [];
    this.editandoNotaDetalleId = null;
    this.filtroPlato = '';
  }


  imprimirTicket() {
    window.print();
  }
}




