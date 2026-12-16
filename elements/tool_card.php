<div class="item">
  <a href="/<?= $slug ?>" class="tool-card-icon" title="<?= htmlspecialchars($title, ENT_QUOTES, 'UTF-8') ?>" aria-label="<?= htmlspecialchars('Open ' . $title, ENT_QUOTES, 'UTF-8') ?>">
    <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#<?= $icon ?>" /></svg>
  </a>
  <h1><a href="/<?= $slug ?>"><?= htmlspecialchars($title, ENT_QUOTES, 'UTF-8') ?></a></h1>
  <p><?= htmlspecialchars($description, ENT_QUOTES, 'UTF-8') ?></p>
</div>
