<?php foreach (require __DIR__ . '/beta_tools.php' as [$slug, $title, $icon, $description, $motion]): ?>
      <section class="demo-slide demo-beta-tool" data-demo-slide data-duration="2900" data-demo-beta-tool="<?= $slug ?>" aria-labelledby="demo-beta-<?= $slug ?>" hidden>
        <svg class="demo-icon" viewBox="0 0 512 512" aria-hidden="true">
          <circle data-demo-beta-ring cx="256" cy="256" r="205" fill="none" stroke="#0080ff" stroke-width="8" opacity="0"></circle>
          <g data-demo-beta-motion="<?= $motion ?>">
            <use href="/icons.svg?v=<?= $iconVersion ?>#<?= $icon ?>"></use>
          </g>
        </svg>
        <div class="demo-caption">
          <h1 id="demo-beta-<?= $slug ?>"><?= htmlspecialchars($title, ENT_QUOTES, 'UTF-8') ?></h1>
          <p data-demo-description><?= htmlspecialchars($description, ENT_QUOTES, 'UTF-8') ?></p>
        </div>
      </section>
<?php endforeach; ?>
