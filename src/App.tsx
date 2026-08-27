import { useState } from 'react'

function App() {
  const [contador, setContador] = useState(0)

  return (
    <>
      {/* Barra de navegação superior */}
      <nav className="navbar navbar-expand-lg navbar-dark bg-danger">
        <div className="container">
          <a className="navbar-brand fw-bold" href="#">
            ❤️ Receitas de Amor
          </a>
          <button
            className="navbar-toggler"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#menu"
          >
            <span className="navbar-toggler-icon"></span>
          </button>
          <div className="collapse navbar-collapse" id="menu">
            <ul className="navbar-nav ms-auto">
              <li className="nav-item">
                <a className="nav-link active" href="#">
                  Início
                </a>
              </li>
              <li className="nav-item">
                <a className="nav-link" href="#receitas">
                  Receitas
                </a>
              </li>
              <li className="nav-item">
                <a className="nav-link" href="#contato">
                  Contato
                </a>
              </li>
            </ul>
          </div>
        </div>
      </nav>

      {/* Cabeçalho de boas-vindas */}
      <header className="bg-light py-5 text-center">
        <div className="container">
          <h1 className="display-4 fw-bold">Receitas feitas com amor</h1>
          <p className="lead text-muted">
            Pratos simples e especiais para contagiar quem você ama.
          </p>
          <button
            type="button"
            className="btn btn-danger btn-lg"
            onClick={() => setContador((c) => c + 1)}
          >
            ❤️ Curtidas: {contador}
          </button>
        </div>
      </header>

      {/* Lista de receitas em cards */}
      <main id="receitas" className="py-5">
        <div className="container">
          <h2 className="mb-4 text-center">Receitas em destaque</h2>
          <div className="row g-4">
            <div className="col-md-4">
              <div className="card h-100 shadow-sm">
                <div className="card-body">
                  <h5 className="card-title">Bolo de chocolate</h5>
                  <p className="card-text">
                    Fofinho e simples, perfeito para o café da tarde.
                  </p>
                  <a href="#" className="btn btn-outline-danger">
                    Ver receita
                  </a>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card h-100 shadow-sm">
                <div className="card-body">
                  <h5 className="card-title">Macarrão do amor</h5>
                  <p className="card-text">
                    Cremoso, rápido e cheio de carinho em cada colherada.
                  </p>
                  <a href="#" className="btn btn-outline-danger">
                    Ver receita
                  </a>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card h-100 shadow-sm">
                <div className="card-body">
                  <h5 className="card-title">Brigadeiro tradicional</h5>
                  <p className="card-text">
                    O doce brasileiro que conquista qualquer coração.
                  </p>
                  <a href="#" className="btn btn-outline-danger">
                    Ver receita
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Rodapé simples */}
      <footer id="contato" className="bg-dark text-light py-3 text-center">
        <div className="container">
          <small>© 2026 Receitas de Amor · Feito com ❤️</small>
        </div>
      </footer>
    </>
  )
}

export default App
