function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <a className="brand" href="#home" aria-label="LifeOS home">
      <span className="brand-mark" aria-hidden="true"><span /></span>
      {!compact && <span>life<span className="brand-light">os</span></span>}
    </a>
  );
}

export default Brand;
