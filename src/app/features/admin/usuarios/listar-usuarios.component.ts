import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { UsuarioService } from '../../../core/services/usuario.service';
import { Usuario } from '../../../core/models/usuario.model';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './listar-usuarios.component.html',
  styleUrls: ['./listar-usuarios.component.css']
})
export class ListarUsuariosComponent implements OnInit {

  usuarios: Usuario[] = [];
  roles: Usuario['rol'][] = ['ADMIN', 'MOZO', 'COCINA', 'CAJERO'];
  emailActual = (localStorage.getItem('email') || '').toLowerCase();

  usuarioEditando: Usuario | null = null;
  formEdit: { nombre: string; email: string; rol: Usuario['rol']; password: string } = {
    nombre: '',
    email: '',
    rol: 'MOZO',
    password: ''
  };
  guardando = false;

  constructor(private usuarioService: UsuarioService) {}

  ngOnInit() {
    this.cargarUsuarios();
  }

  cargarUsuarios() {
    this.usuarioService.listarUsuarios().subscribe({
      next: data => {
        this.usuarios = data || [];
      },
      error: err => {
        alert(err.error?.message || err.error?.error || 'Error al cargar usuarios');
      }
    });
  }

  esUsuarioActual(u: Usuario): boolean {
    return (u.email || '').toLowerCase() === this.emailActual;
  }

  estaActivo(u: Usuario): boolean {
    return u.activo !== false;
  }

  abrirEdicion(u: Usuario) {
    this.usuarioEditando = u;
    this.formEdit = {
      nombre: u.nombre,
      email: u.email,
      rol: u.rol,
      password: ''
    };
  }

  cerrarModal() {
    this.usuarioEditando = null;
    this.guardando = false;
  }

  guardarEdicion() {
    if (!this.usuarioEditando?.id) return;
    if (!this.formEdit.nombre.trim() || !this.formEdit.email.trim()) {
      alert('Nombre y correo electrónico son obligatorios');
      return;
    }

    this.guardando = true;
    const payload: Partial<Usuario> = {
      nombre: this.formEdit.nombre.trim(),
      email: this.formEdit.email.trim(),
      rol: this.formEdit.rol
    };
    if (this.formEdit.password.trim()) {
      payload.password = this.formEdit.password.trim();
    }

    this.usuarioService.actualizarUsuario(this.usuarioEditando.id, payload).subscribe({
      next: () => {
        this.cerrarModal();
        this.cargarUsuarios();
      },
      error: err => {
        this.guardando = false;
        alert(err.error?.message || err.error?.error || 'No se pudo actualizar el usuario');
      }
    });
  }

  toggleEstado(u: Usuario) {
    if (!u.id || this.esUsuarioActual(u)) return;

    const nuevoEstado = !this.estaActivo(u);
    const accion = nuevoEstado ? 'habilitar' : 'inhabilitar';
    if (!confirm(`¿Seguro que deseas ${accion} a ${u.nombre}?`)) return;

    this.usuarioService.cambiarEstado(u.id, nuevoEstado).subscribe({
      next: () => this.cargarUsuarios(),
      error: err => {
        alert(err.error?.message || err.error?.error || 'No se pudo cambiar el estado del usuario');
      }
    });
  }

  eliminarUsuario(u: Usuario) {
    if (!u.id || this.esUsuarioActual(u)) return;

    if (!confirm(`¿Seguro que deseas eliminar permanentemente a ${u.nombre}?`)) return;

    this.usuarioService.eliminarUsuario(u.id).subscribe({
      next: () => this.cargarUsuarios(),
      error: err => {
        alert(err.error?.message || err.error?.error || 'No se pudo eliminar el usuario');
      }
    });
  }
}
