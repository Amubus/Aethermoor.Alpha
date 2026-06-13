using Microsoft.Xna.Framework;

namespace FallenEmpire.Client;

static class Program
{
    [STAThread]
    static void Main()
    {
        using (var game = new Core.Game())
        {
            game.Run();
        }
    }
}