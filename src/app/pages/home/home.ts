import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SupabaseService } from '../../core/supabase.service';
import { Icon } from '../../ui/icon';
import { Lights } from '../../ui/lights';
import { Snow } from '../../ui/snow';
import { Wreath } from '../../ui/wreath';

@Component({
  selector: 'app-home',
  imports: [RouterLink, Icon, Snow, Lights, Wreath],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  private readonly supa = inject(SupabaseService);

  readonly loggedIn = computed(() => !!this.supa.user());
  readonly year = new Date().getFullYear();
  readonly doors = Array.from({ length: 24 }, (_, i) => i + 1);
  readonly giftDays = Array.from({ length: 7 }, (_, i) => i + 25);

  readonly steps = [
    {
      n: '01',
      title: 'Crea tu cuenta',
      text: 'Solo tú entras al panel. Nadie más ve cómo se arma el calendario ni quién lo hizo.',
    },
    {
      n: '02',
      title: 'Llena 31 sorpresas',
      text: 'Prepara 24 puertas y 7 regalos extra con canciones y vales. Puedes editarlos hasta que llegue su día.',
    },
    {
      n: '03',
      title: 'Comparte el link',
      text: 'Mándalo por WhatsApp. Quien lo reciba abre las sorpresas sin registrarse ni descargar nada.',
    },
  ];
}
