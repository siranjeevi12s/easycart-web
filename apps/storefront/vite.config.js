import { defineConfig } from 'vite'

const proxy = {'/api': {target:'https://easycart-api-bsbmhmhceaencqh5.indiasouthcentral-01.azurewebsites.net',changeOrigin:true}}
export default defineConfig({server:{proxy},preview:{proxy}})
