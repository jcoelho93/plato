(function (root) {
  const PLAN_ALL = 'atlantis plan -p .*';
  const UNLOCK = 'atlantis unlock';

  function matchesBase(branch, base) {
    if (!branch) return true;
    const wrapped = /^\/(.*)\/$/.exec(branch);
    return wrapped ? new RegExp(wrapped[1]).test(base) : branch === base;
  }

  function target(project) {
    if (project.name) return `-p ${project.name}`;
    const workspace = project.workspace && project.workspace !== 'default' ? ` -w ${project.workspace}` : '';
    return `-d ${project.dir}${workspace}`;
  }

  function projectsForBase(config, base, prodPattern) {
    const prod = prodPattern ? new RegExp(prodPattern) : null;
    const projects = (config && Array.isArray(config.projects) ? config.projects : []).filter(
      (p) => p && (p.name || p.dir)
    );
    return projects
      .filter((p) => matchesBase(p.branch, base))
      .map((p) => {
        const label = p.name || p.dir;
        return {
          label,
          target: target(p),
          autoplan: !(p.autoplan && p.autoplan.enabled === false),
          prod: prod ? prod.test(label) : false,
        };
      });
  }

  function command(action, project) {
    return `atlantis ${action} ${project.target}`;
  }

  const api = { PLAN_ALL, UNLOCK, projectsForBase, command };
  root.AtlantisProjects = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
