<?php foreach (require __DIR__ . '/beta_tools.php' as [$slug, $title, $icon, $description]): ?>
      <?php if ($slug === 'synthesizer') continue; // Keep the existing promo cut until its scene is ready. ?>
      <section class="demo-slide demo-beta-tool" data-demo-slide data-duration="4000" data-demo-beta-tool="<?= $slug ?>" aria-labelledby="demo-beta-<?= $slug ?>" hidden>
        <svg class="demo-icon" viewBox="0 0 512 512" aria-hidden="true">
          <?php if (!in_array($slug, ['audio_player', 'bpm_circle', 'bpm_curve', 'clock', 'icons', 'tuner', 'visualizer', 'piano'], true)): ?>
          <use href="/icons.svg?v=<?= $iconVersion ?>#<?= $icon ?>"></use>
          <?php endif; ?>
          <?php require __DIR__ . '/beta_demo_parts.php'; ?>
        </svg>
        <div class="demo-caption">
          <h1 id="demo-beta-<?= $slug ?>"><?= htmlspecialchars($title, ENT_QUOTES, 'UTF-8') ?></h1>
          <p data-demo-description><?= htmlspecialchars($description, ENT_QUOTES, 'UTF-8') ?></p>
        </div>
      </section>
<?php endforeach; ?>
