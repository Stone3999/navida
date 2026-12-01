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

  readonly steps = [
    {
      n: '01',
      title: 'Crea tu cuenta',
      text: 'Solo tú entras al panel. Nadie más ve cómo se arma el calendario ni quién lo hizo.',
    },
    {
      n: '02',
      title: 'Llena las 24 puertas',
      text: 'Una frase, una foto con dedicatoria o un video. Puedes editarlas hasta que llegue su día.',
    },
    {
      n: '03',
      title: 'Comparte el link',
      text: 'Mándalo por WhatsApp. Quien lo reciba abre las puertas sin registrarse ni descargar nada.',
    },
  ];
}
