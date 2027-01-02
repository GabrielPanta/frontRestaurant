import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-login',
  standalone: true,
  styleUrls: ['./login.component.css'],
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.component.html'
})
export class LoginComponent implements OnInit {

  error = '';
  cargando = false;
  mostrarPassword = false;
  currentYear = new Date().getFullYear();

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) {
      this.redirigirPorRol(this.auth.getRole());
    }

    this.form.valueChanges.subscribe(() => {
      if (this.error) this.error = '';
    });
  }

  togglePassword() {
    this.mostrarPassword = !this.mostrarPassword;
  }

  private redirigirPorRol(rol: string | null) {
    if (rol === 'ADMIN') this.router.navigate(['/admin']);
    else if (rol === 'MOZO') this.router.navigate(['/mozo/mesas']);
    else if (rol === 'COCINA') this.router.navigate(['/cocina/pedidos']);
    else if (rol === 'CAJERO') this.router.navigate(['/cajero/pedido']);
    else this.router.navigate(['/']);
  }

  submit() {
    if (this.form.invalid || this.cargando) {
      this.form.markAllAsTouched();
      return;
    }

    this.error = '';
    this.cargando = true;

    const payload = {
      email: (this.form.value.email || '').trim().toLowerCase(),
      password: this.form.value.password || ''
    };

    this.auth.login(payload).subscribe({
      next: res => {
        this.cargando = false;
        this.redirigirPorRol(res.rol);
      },
      error: (err) => {
        this.cargando = false;
        if (err.status === 0) {
          this.error = 'No se pudo conectar con el servidor. Verifica que el backend esté activo.';
        } else {
          this.error = err.error?.message || err.error?.error || 'Credenciales incorrectas';
        }
      }
    });
  }
}

