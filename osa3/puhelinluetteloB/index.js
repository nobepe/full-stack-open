require('dotenv').config()
const express = require('express')
const Person = require('./models/person')
const morgan = require('morgan')
const app = express()

app.use(express.json())
app.use(express.static('dist'))
app.use(morgan(':method :url :status :res[content-length] - :response-time ms :body'))

// osoite http://localhost:3001/
app.get('/', (request, response) => {
  response.send('<h1>Hello World!</h1>')
})

// GET reitti http://localhost:3001/info
app.get('/info', (request, response) => {
  Person.countDocuments({}).then(personCount => {
    const currentTime = new Date()

    response.send(`
      <p>Phonebook has info for ${personCount} people</p>
      <p>${currentTime}</p>
    `)
  })
})

// osoite http://localhost:3001/api/persons
app.get('/api/persons', (request, response) => {
  Person.find({}).then(persons => {
    response.json(persons)
  })
})

// DELETE henkilön poistamiseen
app.delete('/api/persons/:id', (request, response, next) => {

  // otetaa poistettavan hlön id
  const id = request.params.id

  // etitään hlö iideen kauta ja poistetaan hänet mongosta
  Person.findByIdAndDelete(id)
    .then(result => {

      // Jos poisto onnistuu eli poistettava muistiinpano on olemassa, vastataan
      // statuskoodilla 204 no content sillä mukaan ei lähetetä mitään dataa
      // ELI:
      // palvelin on käsitellyt pyynnön onnistuneesti, mutta se ei palauta
      // vastauksessa mitään sisältöä
      response.status(204).end()
    })
    // jos poistossa tapahtuu virhe siirretään se eteenpäin
    // virheenkäsittelymiddlewarelle
    .catch(error => next(error))
})

app.get('/api/persons/:id', (request, response, next) => {
  Person.findById(request.params.id)
    .then(person => {
      if (person) {
        response.json(person)
      } else {
        response.status(404).end()
      }
    })
    .catch(error => next(error))
})

// POST uuden henkilön lisäämiseen
app.post('/api/persons', (request, response, next) => {
  const body = request.body

  // tarkistetaan puuttuuko nimi tai puhelinnumero
  if (!body.name || !body.number) {

    // 400 Bad Request -> pyyntö on virheellinen
    return response.status(400).json({
      error: 'name or number missing'
    })
  }

  // tarkistetaan mongodb-tietokannasta,
  // onko samanniminen henkilö jo olemassa
  Person.findOne({ name: body.name })
    .then(existingPerson => {

      // jos löytyy, palautetaan virheilmoitus
      if (existingPerson) {
        return response.status(400).json({
          error: 'name must be unique'
        })
      }
        
      const person = new Person({
        name: body.name,
        number: body.number,
      })

     return person.save().then(savedPerson => {

        // 201 -> uusi hlö on luotu onnistuneesti
        // sit palautetaan tallennettu hlö JSON-muodossa frontendille
        response.status(201).json(savedPerson)
      })
    })
    .catch(error => next(error))
})

// PUT hlön nron päivitys
app.put('/api/persons/:id', (request, response, next) => {
  const body = request.body

  // etitään hlö taas id:n kautta ja päivitetään hänen nronsa
  Person.findById(request.params.id)
    .then(person => {
      if (!person) {
        return response.status(404).end()
      }

      person.number = body.number

      return person.save().then(updatedPerson => {
        response.json(updatedPerson)
      })
    })
    .catch(error => next(error))
})

morgan.token('body', (request) => {
    return JSON.stringify(request.body)
})

const PORT = process.env.PORT || 3001

// virheidenkäsittely middleware
const errorHandler = (error, request, response, next) => {
  console.error(error.message)

  // id:n muoto virheellinen -> 400 Bad Request
  if (error.name === 'CastError') {
    return response.status(400).send({ error: 'malformatted id' })
  } else if (error.name === 'ValidationError') {
    return response.status(400).json({ error: error.message })
  }

  next(error)
}

// tämä tulee kaikkien muiden middlewarejen ja routejen rekisteröinnin jälkeen!
app.use(errorHandler)

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})
