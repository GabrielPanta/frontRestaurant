import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Usuario } from '../models/usuario.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class UsuarioService {

  private authApi = `${environment.apiUrl}/auth`;
  private usuariosApi = `${environment.apiUrl}/usuarios`;

  constructor(private http: HttpClient) {}

  crearUsuario(usuario: Usuario) {
    return this.http.post(`${this.authApi}/register`, usuario);
  }

  listarUsuarios() {
    return this.http.get<Usuario[]>(`${this.usuariosApi}/all`);
  }

  actualizarUsuario(id: number, data: Partial<Usuario>) {
    return this.http.put<Usuario>(`${this.usuariosApi}/${id}`, data);
  }

  cambiarEstado(id: number, activo: boolean) {
    return this.http.put<Usuario>(`${this.usuariosApi}/${id}/estado`, null, {
      params: { activo }
    });
  }

  eliminarUsuario(id: number) {
    return this.http.delete(`${this.usuariosApi}/${id}`);
  }

}

