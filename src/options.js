const owners = document.getElementById('owners');
const prodPattern = document.getElementById('prodPattern');
const status = document.getElementById('status');

AtlantisSettings.load().then((settings) => {
  owners.value = settings.owners.join('\n');
  prodPattern.value = settings.prodPattern;
});

document.getElementById('save').addEventListener('click', async () => {
  try {
    new RegExp(prodPattern.value);
  } catch (err) {
    status.textContent = `Invalid pattern: ${err.message}`;
    return;
  }
  await AtlantisSettings.save({
    owners: owners.value.split(/[\s,]+/).filter(Boolean),
    prodPattern: prodPattern.value,
  });
  status.textContent = 'Saved';
});
