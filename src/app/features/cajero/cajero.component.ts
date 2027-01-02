import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PedidoService } from '../../core/services/pedido.service';
import { CajaService } from '../../core/services/caja.service';

@Component({
  selector: 'app-cajero',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './cajero.component.html',
  styleUrls: ['./cajero.component.css']
})
export class CajeroComponent implements OnInit, OnDestroy {

  tabActiva: 'COBRAR' | 'BOLETAS' | 'CIERRE' = 'COBRAR';

  // Tab 1: Por cobrar
  pedidos: any[] = [];
  detalles: { [key: number]: any[] } = {};
  pedidoSeleccionado: any = null;
  metodoPagoSeleccionado: 'EFECTIVO' | 'TARJETA' | 'YAPE_PLIN' = 'EFECTIVO';
  loading = false;

  // Tab 2: Boletas emitidas
  boletas: any[] = [];
  boletaSeleccionada: any = null;
  fechaInicio: string = '';
  fechaFin: string = '';
  busquedaBoleta = '';
  cargandoBoletas = false;

  // Tab 3: Cierre de caja
  resumenCaja: any = null;
  historialCierres: any[] = [];
  montoApertura: number = 0;
  efectivoContado: number | null = null;
  observacionesCierre = '';
  procesandoCaja = false;
  mensajeCaja = '';

  private intervalo: any;

  constructor(
    private pedidoService: PedidoService,
    private cajaService: CajaService
  ) {}

  ngOnInit(): void {
    const hoy = this.formatearFechaISO(new Date());
    this.fechaInicio = hoy;
    this.fechaFin = hoy;

    this.cargarPedidos();
    this.cargarBoletas();
    this.cargarCierreCaja();

    this.intervalo = setInterval(() => {
      if (this.tabActiva === 'COBRAR') {
        this.cargarPedidos(true);
      } else if (this.tabActiva === 'CIERRE') {
        this.cargarCierreCaja();
      }
    }, 10000);
  }

  ngOnDestroy(): void {
    if (this.intervalo) {
      clearInterval(this.intervalo);
    }
  }

  formatearFechaISO(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  cambiarTab(tab: 'COBRAR' | 'BOLETAS' | 'CIERRE') {
    this.tabActiva = tab;
    this.mensajeCaja = '';
    if (tab === 'COBRAR') this.cargarPedidos();
    if (tab === 'BOLETAS') this.cargarBoletas();
    if (tab === 'CIERRE') this.cargarCierreCaja();
  }

  cargarPedidos(silencioso = false) {
    if (!silencioso) this.loading = true;
    this.pedidoService.pedidosPorEstado('LISTO').subscribe({
      next: data => {
        this.pedidos = data || [];
        this.loading = false;

        if (this.pedidoSeleccionado) {
          const actualizado = this.pedidos.find(p => p.id === this.pedidoSeleccionado.id);
          this.pedidoSeleccionado = actualizado || (this.pedidos.length > 0 ? this.pedidos[0] : null);
        } else if (this.pedidos.length > 0) {
          this.seleccionarPedido(this.pedidos[0]);
        }

        this.pedidos.forEach(p => this.cargarDetalles(p.id));
      },
      error: () => (this.loading = false)
    });
  }

  seleccionarPedido(pedido: any) {
    this.pedidoSeleccionado = pedido;
    this.metodoPagoSeleccionado = 'EFECTIVO';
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
    const labelMetodo = this.etiquetaMetodoPago(this.metodoPagoSeleccionado);
    if (!confirm(`¿Confirmar cobro (${labelMetodo}) y cierre del pedido #${pedidoId}?`)) return;

    this.pedidoService.cerrarPedido(pedidoId, this.metodoPagoSeleccionado).subscribe({
      next: () => {
        this.pedidoSeleccionado = null;
        this.cargarPedidos();
        this.cargarBoletas();
        this.cargarCierreCaja();
      },
      error: err => alert(err.error?.message || err.error?.error || 'Error al cerrar el pedido')
    });
  }

  // BOLETAS EMITIDAS
  cargarBoletas() {
    this.cargandoBoletas = true;
    this.pedidoService.boletasPorRango(this.fechaInicio, this.fechaFin).subscribe({
      next: data => {
        this.boletas = data || [];
        this.cargandoBoletas = false;

        if (this.boletaSeleccionada) {
          const encontrada = this.boletas.find(b => b.id === this.boletaSeleccionada.id);
          this.boletaSeleccionada = encontrada || (this.boletas.length > 0 ? this.boletas[0] : null);
        } else if (this.boletas.length > 0) {
          this.seleccionarBoleta(this.boletas[0]);
        }
      },
      error: () => (this.cargandoBoletas = false)
    });
  }

  get boletasFiltradas(): any[] {
    const q = this.busquedaBoleta.trim().toLowerCase();
    if (!q) return this.boletas;
    return this.boletas.filter(b => {
      const idStr = `#${b.id}`;
      const mesaStr = b.mesa ? `mesa ${b.mesa.numero}` : 'para llevar';
      const clienteStr = (b.nombreCliente || '').toLowerCase();
      const mozoStr = (b.mozo?.nombre || '').toLowerCase();
      return (
        idStr.includes(q) ||
        String(b.id).includes(q) ||
        mesaStr.includes(q) ||
        clienteStr.includes(q) ||
        mozoStr.includes(q)
      );
    });
  }

  seleccionarBoleta(boleta: any) {
    this.boletaSeleccionada = boleta;
    if (!this.detalles[boleta.id]) {
      this.cargarDetalles(boleta.id);
    }
  }

  get ticketVisible(): any {
    return this.tabActiva === 'BOLETAS' ? this.boletaSeleccionada : this.pedidoSeleccionado;
  }

  etiquetaMetodoPago(metodo?: string | null): string {
    if (metodo === 'TARJETA') return 'Tarjeta';
    if (metodo === 'YAPE_PLIN') return 'Yape / Plin';
    return 'Efectivo';
  }

  // CIERRE DE CAJA
  cargarCierreCaja() {
    this.cajaService.resumenActual().subscribe({
      next: data => {
        this.resumenCaja = data;
      },
      error: err => console.error('Error cargando resumen de caja', err)
    });

    this.cajaService.historial().subscribe({
      next: data => {
        this.historialCierres = data || [];
      },
      error: err => console.error('Error cargando historial de cierres', err)
    });
  }

  abrirCaja() {
    if (this.montoApertura < 0) {
      alert('El monto inicial no puede ser negativo');
      return;
    }

    this.procesandoCaja = true;
    this.cajaService.abrirCaja(Number(this.montoApertura) || 0).subscribe({
      next: () => {
        this.procesandoCaja = false;
        this.mensajeCaja = '✅ Caja abierta correctamente.';
        this.cargarCierreCaja();
      },
      error: err => {
        this.procesandoCaja = false;
        alert(err.error?.message || err.error?.error || 'No se pudo abrir la caja');
      }
    });
  }

  get efectivoEsperadoCalculado(): number {
    if (!this.resumenCaja) return 0;
    if (this.resumenCaja.cajaAbierta) {
      return Number(this.resumenCaja.efectivoEsperado || 0);
    }
    return (Number(this.montoApertura) || 0) + Number(this.resumenCaja.totalEfectivo || 0);
  }

  get diferenciaPreview(): number | null {
    if (this.efectivoContado === null || this.efectivoContado === undefined || (this.efectivoContado as any) === '') {
      return null;
    }
    return Math.round((Number(this.efectivoContado) - this.efectivoEsperadoCalculado) * 100) / 100;
  }

  registrarCierreCaja() {
    if (this.efectivoContado === null || this.efectivoContado === undefined || Number(this.efectivoContado) < 0) {
      alert('Ingresa el efectivo contado físicamente en caja');
      return;
    }

    const alertaAbiertos =
      (this.resumenCaja?.pedidosPorCobrar || 0) > 0 || (this.resumenCaja?.pedidosEnCocina || 0) > 0
        ? '\n⚠️ Aún existen pedidos activos en cocina o por cobrar.\n'
        : '';

    const diff = this.diferenciaPreview ?? 0;
    const textoCuadre =
      diff === 0
        ? 'Cuadre exacto (S/ 0.00)'
        : diff > 0
          ? `Sobrante de +S/ ${diff.toFixed(2)}`
          : `Faltante de -S/ ${Math.abs(diff).toFixed(2)}`;

    if (!confirm(`${alertaAbiertos}¿Confirmar cierre de caja?\nResultado del arqueo: ${textoCuadre}`)) {
      return;
    }

    this.procesandoCaja = true;
    this.cajaService
      .cerrarCaja({
        efectivoContado: Number(this.efectivoContado),
        montoInicial: this.resumenCaja?.cajaAbierta ? undefined : Number(this.montoApertura) || 0,
        observaciones: this.observacionesCierre
      })
      .subscribe({
        next: () => {
          this.procesandoCaja = false;
          this.efectivoContado = null;
          this.observacionesCierre = '';
          this.montoApertura = 0;
          this.mensajeCaja = '✅ Cierre de caja registrado correctamente.';
          this.cargarCierreCaja();
        },
        error: err => {
          this.procesandoCaja = false;
          alert(err.error?.message || err.error?.error || 'No se pudo registrar el cierre de caja');
        }
      });
  }

  imprimirTicket() {
    window.print();
  }
}